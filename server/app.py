#!/usr/bin/env python3
"""Connecta - Local Community (Coimbatore -> Senjerimalai)
Shared SQLite Backend API + Static Web & Direct APK Download Server.

Zero external dependencies (Python 3.10+ stdlib: http.server, sqlite3, hashlib, hmac, secrets).
Serves:
  - Web app static files (index.html, css/, js/)
  - REST API with PBKDF2-HMAC-SHA256 auth, expiring bearer sessions, and server-side RBAC
  - Direct Android APK download at /Connecta.apk (with proper MIME & Content-Disposition)
"""

from __future__ import annotations

import copy
import datetime as dt
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SERVER_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("CONNECTA_DB_PATH", str(SERVER_DIR / "connecta.db")))
APK_PATH = PROJECT_ROOT / "Connecta.apk"
PORT = int(os.environ.get("CONNECTA_PORT", "8080"))
HOST = os.environ.get("CONNECTA_HOST", "0.0.0.0")

FIXED_LOCATION = {
    "city": "Coimbatore",
    "locality": "Senjerimalai",
    "state": "Tamil Nadu",
    "pincode": "641665",
    "taluk": "Sulur",
    "label": "Coimbatore \u2192 Senjerimalai",
    "landmark": "Senjerimalai Sri Subramanya Swamy Hill Temple",
    "locked": True,
}

VALID_ROLES = {"resident", "coordinator", "admin"}
PBKDF2_ITERATIONS = 120_000
SESSION_TTL_SECONDS = 24 * 60 * 60
MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_SECONDS = 30
MAX_REQUEST_BYTES = 6 * 1024 * 1024  # 6 MB (allows 2 MB base64 photo uploads safely)

ALLOWED_STATIC_TOP = {"index.html", "css", "js", "README.md"}
BLOCKED_EXTENSIONS = {".db", ".db-wal", ".db-shm", ".jks", ".keystore", ".py", ".pyc"}

DEMO_SEED_ACCOUNTS = [
    ("usr-demo-admin", "Demo Administrator", "admin@senjerimalai.local", "Admin Office", "admin", "Admin@2026"),
    ("usr-demo-coord", "Demo Owner / Coordinator", "coordinator@senjerimalai.local", "B1-101", "coordinator", "Coord@2026"),
    ("usr-demo-resident", "Demo Resident", "resident@senjerimalai.local", "B1-102", "resident", "Resident@2026"),
]

_db_lock = threading.Lock()
_login_attempts: dict[str, tuple[int, float]] = {}


def utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = salt_hex or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt),
        PBKDF2_ITERATIONS,
    ).hex()
    return salt, digest


def verify_password(password: str, salt_hex: str, expected_hash: str) -> bool:
    _, actual = hash_password(password, salt_hex)
    return hmac.compare_digest(actual, expected_hash)


def is_valid_email(email: str) -> bool:
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email))


def is_real_phone(phone: str) -> bool:
    digits = re.sub(r"\D", "", str(phone or ""))
    return 10 <= len(digits) <= 15 and not re.match(r"^0+$", digits) and "00000" not in digits


def enforce_fixed_location(state: dict) -> dict:
    comm = dict(state.get("community") or {})
    comm.update({
        "locality": FIXED_LOCATION["locality"],
        "city": FIXED_LOCATION["city"],
        "state": FIXED_LOCATION["state"],
        "pincode": FIXED_LOCATION["pincode"],
        "taluk": FIXED_LOCATION["taluk"],
        "locationLabel": FIXED_LOCATION["label"],
        "locationLocked": True,
    })
    state["community"] = comm
    return state


def sanitize_state_for_role(state: dict, role: str) -> dict:
    """Strip private resident phone numbers for non-admin users."""
    out = copy.deepcopy(state)
    enforce_fixed_location(out)
    if role != "admin":
        for flat in out.get("flats", []):
            flat["ownerContactPrivate"] = ""
        for house in out.get("rentalHouses", []):
            house["contactPrivate"] = ""
        for res in out.get("residents", []):
            res["phone"] = ""
            res["altPhone"] = ""
    return out


def sanitize_providers(providers: list) -> list:
    out = []
    for p in providers:
        item = dict(p)
        if not is_real_phone(item.get("phone", "")):
            item["verified"] = False
        out.append(item)
    return out


def get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with _db_lock:
        conn = get_conn()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    unit_ref TEXT DEFAULT '',
                    role TEXT NOT NULL CHECK(role IN ('resident','coordinator','admin')),
                    location_label TEXT NOT NULL,
                    is_demo INTEGER DEFAULT 0,
                    password_salt TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    expires_at REAL NOT NULL,
                    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                CREATE TABLE IF NOT EXISTS app_state (
                    key TEXT PRIMARY KEY,
                    json_value TEXT NOT NULL,
                    version INTEGER NOT NULL DEFAULT 1,
                    updated_at TEXT NOT NULL,
                    updated_by TEXT DEFAULT ''
                );
                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    actor_id TEXT,
                    action TEXT NOT NULL,
                    detail TEXT,
                    created_at TEXT NOT NULL
                );
                """
            )
            count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if count == 0:
                now = utc_now_iso()
                for uid, name, email, unit_ref, role, pw in DEMO_SEED_ACCOUNTS:
                    salt, digest = hash_password(pw)
                    conn.execute(
                        """INSERT INTO users (id,name,email,unit_ref,role,location_label,is_demo,password_salt,password_hash,created_at)
                           VALUES (?,?,?,?,?,?,1,?,?,?)""",
                        (uid, name, email, unit_ref, role, FIXED_LOCATION["label"], salt, digest, now),
                    )
            conn.commit()
        finally:
            conn.close()


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def user_dto(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "unitRef": row["unit_ref"] or "",
        "role": row["role"],
        "locationLabel": FIXED_LOCATION["label"],
        "isDemo": bool(row["is_demo"]),
        "createdAt": row["created_at"],
    }


def log_audit(conn: sqlite3.Connection, actor_id: str | None, action: str, detail: str = "") -> None:
    conn.execute(
        "INSERT INTO audit_log (actor_id, action, detail, created_at) VALUES (?,?,?,?)",
        (actor_id or "", action, detail[:300], utc_now_iso()),
    )


class ConnectaHandler(BaseHTTPRequestHandler):
    server_version = "ConnectaServer/1.0"

    def log_message(self, fmt: str, *args) -> None:
        sys.stdout.write(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {fmt % args}\n")
        sys.stdout.flush()

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if length < 0 or length > MAX_REQUEST_BYTES:
            return None
        raw = self.rfile.read(length) if length else b"{}"
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else None
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None

    def _get_auth_user(self) -> sqlite3.Row | None:
        auth_header = self.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None
        token = auth_header[7:].strip()
        if not token:
            return None
        th = token_hash(token)
        now = time.time()
        with _db_lock:
            conn = get_conn()
            try:
                row = conn.execute(
                    """SELECT u.*, s.expires_at FROM sessions s
                       JOIN users u ON u.id = s.user_id
                       WHERE s.token_hash = ?""",
                    (th,),
                ).fetchone()
                if not row:
                    return None
                if row["expires_at"] < now:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (th,))
                    conn.commit()
                    return None
                return row
            finally:
                conn.close()

    def _create_session(self, conn: sqlite3.Connection, user_id: str) -> str:
        token = secrets.token_urlsafe(32)
        now = time.time()
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)",
            (token_hash(token), user_id, now, now + SESSION_TTL_SECONDS),
        )
        return token

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Allow", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.end_headers()

    def do_HEAD(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if path == "/Connecta.apk":
            self._serve_apk(head_only=True)
            return
        if path.startswith("/api/"):
            self._send_json(HTTPStatus.OK, {"ok": True})
            return
        self._serve_static(path, head_only=True)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        if path == "/api/health":
            self._send_json(HTTPStatus.OK, {
                "ok": True,
                "backend": "sqlite",
                "location": FIXED_LOCATION["label"],
                "apkAvailable": APK_PATH.is_file(),
            })
            return

        if path == "/api/auth/me":
            user = self._get_auth_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
                return
            self._send_json(HTTPStatus.OK, {"ok": True, "user": user_dto(user)})
            return

        if path == "/api/users":
            user = self._get_auth_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
                return
            if user["role"] != "admin":
                self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Administrator access required."})
                return
            with _db_lock:
                conn = get_conn()
                try:
                    rows = conn.execute("SELECT * FROM users ORDER BY created_at ASC").fetchall()
                    self._send_json(HTTPStatus.OK, {"ok": True, "users": [user_dto(r) for r in rows]})
                finally:
                    conn.close()
            return

        if path == "/api/state":
            user = self._get_auth_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
                return
            with _db_lock:
                conn = get_conn()
                try:
                    row = conn.execute("SELECT json_value, version, updated_at FROM app_state WHERE key = 'community_directory'").fetchone()
                    if not row:
                        self._send_json(HTTPStatus.OK, {"ok": True, "state": None, "version": 0})
                        return
                    state = json.loads(row["json_value"])
                    safe_state = sanitize_state_for_role(state, user["role"])
                    self._send_json(HTTPStatus.OK, {
                        "ok": True,
                        "state": safe_state,
                        "version": row["version"],
                        "updatedAt": row["updated_at"],
                    })
                finally:
                    conn.close()
            return

        if path == "/Connecta.apk":
            self._serve_apk(head_only=False)
            return

        if path.startswith("/api/"):
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "API endpoint not found."})
            return

        self._serve_static(path, head_only=False)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        body = self._read_json()
        if body is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid JSON body."})
            return

        if path == "/api/auth/register":
            self._handle_register(body)
            return
        if path == "/api/auth/login":
            self._handle_login(body)
            return
        if path == "/api/auth/logout":
            self._handle_logout()
            return
        if path == "/api/auth/change-password":
            self._handle_change_password(body)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "API endpoint not found."})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        if unquote(parsed.path) == "/api/state":
            self._handle_put_state()
            return
        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "API endpoint not found."})

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        m = re.match(r"^/api/users/([^/]+)/role$", unquote(parsed.path))
        if m:
            self._handle_update_role(m.group(1))
            return
        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "API endpoint not found."})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        m = re.match(r"^/api/users/([^/]+)$", unquote(parsed.path))
        if m:
            self._handle_delete_user(m.group(1))
            return
        self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "API endpoint not found."})

    def _handle_register(self, body: dict) -> None:
        name = str(body.get("name", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        unit_ref = str(body.get("unitRef", "")).strip()
        password = str(body.get("password", ""))
        confirm = str(body.get("confirmPassword", ""))

        if len(name) < 2:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Enter your full name (at least 2 characters)."})
            return
        if not is_valid_email(email):
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Enter a valid email address."})
            return
        if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Password must be at least 8 characters with letters and numbers."})
            return
        if password != confirm:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Passwords do not match."})
            return

        uid = "usr-" + secrets.token_hex(6)
        salt, digest = hash_password(password)
        now = utc_now_iso()
        with _db_lock:
            conn = get_conn()
            try:
                if conn.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
                    self._send_json(HTTPStatus.CONFLICT, {"ok": False, "error": "An account with this email already exists."})
                    return
                # Force lowest-privilege role on self-registration
                conn.execute(
                    """INSERT INTO users (id,name,email,unit_ref,role,location_label,is_demo,password_salt,password_hash,created_at)
                       VALUES (?,?,?,?, 'resident', ?, 0, ?, ?, ?)""",
                    (uid, name, email, unit_ref, FIXED_LOCATION["label"], salt, digest, now),
                )
                token = self._create_session(conn, uid)
                log_audit(conn, uid, "register", f"Registered resident {email}")
                row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                conn.commit()
                self._send_json(HTTPStatus.CREATED, {"ok": True, "token": token, "user": user_dto(row)})
            finally:
                conn.close()

    def _handle_login(self, body: dict) -> None:
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        key = f"{self.client_address[0]}:{email}"
        now_t = time.time()
        attempts, locked_until = _login_attempts.get(key, (0, 0.0))
        if locked_until > now_t:
            wait = int(locked_until - now_t) + 1
            self._send_json(HTTPStatus.TOO_MANY_REQUESTS, {"ok": False, "error": f"Too many failed attempts. Try again in {wait} seconds."})
            return
        if not email or not password:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Enter both email address and password."})
            return

        with _db_lock:
            conn = get_conn()
            try:
                row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not row or not verify_password(password, row["password_salt"], row["password_hash"]):
                    attempts += 1
                    if attempts >= MAX_LOGIN_ATTEMPTS:
                        _login_attempts[key] = (0, now_t + LOCKOUT_SECONDS)
                    else:
                        _login_attempts[key] = (attempts, 0.0)
                    self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Invalid email or password."})
                    return
                _login_attempts.pop(key, None)
                token = self._create_session(conn, row["id"])
                log_audit(conn, row["id"], "login", f"Signed in {email}")
                conn.commit()
                self._send_json(HTTPStatus.OK, {"ok": True, "token": token, "user": user_dto(row)})
            finally:
                conn.close()

    def _handle_logout(self) -> None:
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            th = token_hash(auth_header[7:].strip())
            with _db_lock:
                conn = get_conn()
                try:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (th,))
                    conn.commit()
                finally:
                    conn.close()
        self._send_json(HTTPStatus.OK, {"ok": True})

    def _handle_change_password(self, body: dict) -> None:
        user = self._get_auth_user()
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
            return
        cur_pw = str(body.get("currentPassword", ""))
        new_pw = str(body.get("newPassword", ""))
        confirm = str(body.get("confirmPassword", ""))
        if len(new_pw) < 8:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "New password must be at least 8 characters long."})
            return
        if new_pw != confirm:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "New passwords do not match."})
            return
        if not verify_password(cur_pw, user["password_salt"], user["password_hash"]):
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Current password is incorrect."})
            return
        salt, digest = hash_password(new_pw)
        with _db_lock:
            conn = get_conn()
            try:
                conn.execute("UPDATE users SET password_salt=?, password_hash=? WHERE id=?", (salt, digest, user["id"]))
                log_audit(conn, user["id"], "change_password", "Password rotated")
                conn.commit()
            finally:
                conn.close()
        self._send_json(HTTPStatus.OK, {"ok": True})

    def _handle_update_role(self, target_id: str) -> None:
        user = self._get_auth_user()
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
            return
        if user["role"] != "admin":
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Administrator access required."})
            return
        body = self._read_json() or {}
        next_role = str(body.get("role", ""))
        if next_role not in VALID_ROLES:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Invalid role."})
            return
        if target_id == user["id"] and next_role != "admin":
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "You cannot remove your own Administrator role."})
            return
        with _db_lock:
            conn = get_conn()
            try:
                row = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
                if not row:
                    self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Account not found."})
                    return
                conn.execute("UPDATE users SET role = ? WHERE id = ?", (next_role, target_id))
                log_audit(conn, user["id"], "role_change", f"{target_id} -> {next_role}")
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
                conn.commit()
                self._send_json(HTTPStatus.OK, {"ok": True, "user": user_dto(updated)})
            finally:
                conn.close()

    def _handle_delete_user(self, target_id: str) -> None:
        user = self._get_auth_user()
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
            return
        if user["role"] != "admin":
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Administrator access required."})
            return
        if target_id == user["id"]:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "You cannot delete your own active account."})
            return
        with _db_lock:
            conn = get_conn()
            try:
                cur = conn.execute("DELETE FROM users WHERE id = ?", (target_id,))
                if cur.rowcount == 0:
                    self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Account not found."})
                    return
                log_audit(conn, user["id"], "delete_user", f"Deleted {target_id}")
                conn.commit()
                self._send_json(HTTPStatus.OK, {"ok": True})
            finally:
                conn.close()

    def _handle_put_state(self) -> None:
        user = self._get_auth_user()
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"ok": False, "error": "Authentication required."})
            return
        body = self._read_json()
        if not body or not isinstance(body.get("state"), dict):
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": "Missing state object."})
            return
        incoming = body["state"]
        role = user["role"]

        with _db_lock:
            conn = get_conn()
            try:
                existing_row = conn.execute(
                    "SELECT json_value, version FROM app_state WHERE key = 'community_directory'"
                ).fetchone()

                if existing_row is None:
                    if role != "admin":
                        self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Administrator initializes shared database."})
                        return
                    merged = enforce_fixed_location(copy.deepcopy(incoming))
                    merged["providers"] = sanitize_providers(merged.get("providers", []))
                    version = 1
                else:
                    current = json.loads(existing_row["json_value"])
                    version = int(existing_row["version"]) + 1
                    if role == "admin":
                        merged = enforce_fixed_location(copy.deepcopy(incoming))
                        merged["providers"] = sanitize_providers(merged.get("providers", []))
                    elif role == "coordinator":
                        merged = copy.deepcopy(current)
                        # Coordinators may update complaints, notifications & provider reviews only
                        if isinstance(incoming.get("issues"), list):
                            merged["issues"] = incoming["issues"]
                        if isinstance(incoming.get("notifications"), list):
                            merged["notifications"] = incoming["notifications"]
                        if isinstance(incoming.get("providers"), list):
                            inc_reviews = {p.get("id"): p.get("reviews") for p in incoming["providers"] if isinstance(p, dict)}
                            for p in merged.get("providers", []):
                                if p.get("id") in inc_reviews and isinstance(inc_reviews[p["id"]], list):
                                    p["reviews"] = inc_reviews[p["id"]]
                    else:
                        # Residents may submit new issues (own ID only), mark own notifications read & post reviews
                        merged = copy.deepcopy(current)
                        if isinstance(incoming.get("issues"), list):
                            existing_ids = {i.get("id") for i in merged.get("issues", [])}
                            for iss in incoming["issues"]:
                                if isinstance(iss, dict) and iss.get("id") not in existing_ids:
                                    iss = copy.deepcopy(iss)
                                    iss["reportedById"] = user["id"]
                                    iss["reportedByName"] = user["name"]
                                    iss["status"] = "Submitted"
                                    iss["assignedProviderId"] = ""
                                    iss["assignedProviderName"] = ""
                                    merged.setdefault("issues", []).insert(0, iss)
                        if isinstance(incoming.get("notifications"), list):
                            inc_ntfs = {n.get("id"): n for n in incoming["notifications"] if isinstance(n, dict)}
                            cur_ntf_ids = set()
                            for n in merged.get("notifications", []):
                                cur_ntf_ids.add(n.get("id"))
                                inc_n = inc_ntfs.get(n.get("id"))
                                if inc_n and user["id"] in (inc_n.get("readBy") or []):
                                    n.setdefault("readBy", [])
                                    if user["id"] not in n["readBy"]:
                                        n["readBy"].append(user["id"])
                            for nid, inc_n in inc_ntfs.items():
                                if nid not in cur_ntf_ids and inc_n.get("type") == "new-issue":
                                    merged.setdefault("notifications", []).insert(0, inc_n)
                        if isinstance(incoming.get("providers"), list):
                            inc_reviews = {p.get("id"): p.get("reviews") for p in incoming["providers"] if isinstance(p, dict)}
                            for p in merged.get("providers", []):
                                if p.get("id") in inc_reviews and isinstance(inc_reviews[p["id"]], list):
                                    cur_rev_ids = {r.get("id") for r in p.get("reviews", [])}
                                    for r in inc_reviews[p["id"]]:
                                        if isinstance(r, dict) and r.get("id") not in cur_rev_ids and not r.get("isDemo"):
                                            p.setdefault("reviews", []).insert(0, r)

                now = utc_now_iso()
                conn.execute(
                    """INSERT INTO app_state (key, json_value, version, updated_at, updated_by)
                       VALUES ('community_directory', ?, ?, ?, ?)
                       ON CONFLICT(key) DO UPDATE SET
                         json_value=excluded.json_value,
                         version=excluded.version,
                         updated_at=excluded.updated_at,
                         updated_by=excluded.updated_by""",
                    (json.dumps(merged), version, now, user["id"]),
                )
                log_audit(conn, user["id"], "state_update", f"role={role} v={version}")
                conn.commit()
                self._send_json(HTTPStatus.OK, {
                    "ok": True,
                    "version": version,
                    "updatedAt": now,
                    "state": sanitize_state_for_role(merged, role),
                })
            finally:
                conn.close()

    def _serve_apk(self, head_only: bool) -> None:
        if not APK_PATH.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Connecta.apk not built yet."})
            return
        size = APK_PATH.stat().st_size
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/vnd.android.package-archive")
        self.send_header("Content-Disposition", 'attachment; filename="Connecta.apk"')
        self.send_header("Content-Length", str(size))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if not head_only:
            with APK_PATH.open("rb") as fh:
                while True:
                    chunk = fh.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)

    def _serve_static(self, req_path: str, head_only: bool) -> None:
        rel = req_path.lstrip("/") or "index.html"
        if ".." in Path(rel).parts or "\\" in rel or rel.startswith("."):
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Forbidden path."})
            return
        top = rel.split("/", 1)[0]
        if top not in ALLOWED_STATIC_TOP:
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Not found."})
            return
        target = (PROJECT_ROOT / rel).resolve()
        try:
            target.relative_to(PROJECT_ROOT.resolve())
        except ValueError:
            self._send_json(HTTPStatus.FORBIDDEN, {"ok": False, "error": "Forbidden path."})
            return
        if target.suffix.lower() in BLOCKED_EXTENSIONS or not target.is_file():
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": "Not found."})
            return
        mime, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".js":
            mime = "application/javascript; charset=utf-8"
        elif target.suffix == ".css":
            mime = "text/css; charset=utf-8"
        elif target.suffix == ".html":
            mime = "text/html; charset=utf-8"
        data = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if not head_only:
            self.wfile.write(data)


def main() -> None:
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), ConnectaHandler)
    print(f"Connecta Shared Backend & APK Download Server running on http://{HOST}:{PORT}")
    print(f"SQLite Database: {DB_PATH}")
    print(f"APK File: {APK_PATH} (exists={APK_PATH.is_file()})")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down Connecta server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
