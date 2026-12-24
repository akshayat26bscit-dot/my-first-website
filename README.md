# Connecta – Local Community

## App Name

**Connecta – Local Community**  
Residential Community Management Application for **Coimbatore → Senjerimalai, Tamil Nadu 641665**.

---

## Objectives

1. Maintain a structured, up-to-date digital directory for Senjerimalai's **3 apartment buildings (30 flats)** and **Rental Building (6 houses)**.
2. Protect resident privacy by never displaying personal resident phone numbers or enabling calling for residents.
3. Enable residents to call **only Administrator-verified service providers** across 7 core categories (36 profiles).
4. Provide a transparent end-to-end **Issue Portal & Complaint Tracking** workflow with unique Complaint IDs and live notifications.
5. Keep residents informed with **Community Announcements** and one-tap **Emergency Help (`112`, `108`, `101`, `100`)**.
6. Provide a **secure shared SQLite database backend** for multi-device synchronization.

---

## Features

| Module | Summary |
|---|---|
| **Modern Blue-and-White UI** | Responsive desktop sidebar + mobile bottom navigation, gradients, accessible modals, and crisp SVG icons. |
| **Fixed Community Location** | Permanently locked to **`Coimbatore → Senjerimalai` (641665)** across auth, forms, and imports. |
| **Auth & Role-Based Access** | PBKDF2-SHA-256 password hashing (random salt), expiring sessions, 5-attempt lockout, and RBAC for **Resident**, **Owner / Coordinator**, and **Administrator**. Self-registration defaults strictly to `Resident`. |
| **Apartment Structure** | **3 buildings × 10 flats = 30 flats** (`B1`: 7 sold / 3 unsold, `B2`: 8 sold / 2 unsold, `B3`: 4 sold / 6 unsold; total **19 sold, 11 unsold**). No invented owner names. |
| **Rental Building** | Separate **Rental Building (`RB`)** with **6 houses** (`RB-H1`–`RB-H3` occupied, `RB-H4`–`RB-H6` vacant). Admin-managed family records with no invented names. |
| **Community Directory** | Unified live directory for the **19 apartment owners + 3 rented families (22 units)** showing only permitted details (building, unit code, status, occupancy). |
| **Admin Management** | Only Administrators can add, edit, or delete apartment, rental, resident, provider, and announcement records. Add Member is removed from Home and Directory. |
| **7 Service Categories (36 Providers)** | Plumbing (2), Electrical (5), Water Supply (4), Cleaning (10), Security (6), Carpentry (4), General Maintenance (5). |
| **Demo Provider Profiles** | 36 individual profiles clearly labeled as fictional demos with inactive placeholder contacts until Admin verifies real 10-digit numbers. |
| **5-Star Ratings & Reviews** | Interactive 1–5 star ratings and reviews; sample ratings clearly tagged **Demo Data**. |
| **Call Portal & Privacy** | 7 attractive category cards → individual provider listings. `Call Now` (`tel:`) is enabled **strictly** for Admin-verified real provider numbers. Zero resident calling links or displayed resident phone numbers. |
| **Issue Portal & Tracking** | 8 issue categories, priority levels, optional JPG/PNG/WebP photo upload (`≤ 2 MB`), unique `CMP-YYYY-XXXX` ID, Coordinator/Admin review & provider assignment, 5-step tracker (`Submitted`, `Under Review`, `Provider Assigned`, `In Progress`, `Resolved`), and in-app notifications. |
| **Emergency Help** | Direct one-tap access to **India's `112`**, **Ambulance (`108`)**, **Fire (`101`)**, and **Police (`100`)**, plus one-tap Senjerimalai address copying. |
| **Community Announcements** | Water interruptions, electricity updates, cleaning schedules, maintenance notices, meetings, and other alerts with pinning, demo tags, and broadcast notifications. |
| **Onboarding & Support** | Auto-showing 6-step **First-Time Tutorial** (`Skip` / `Get Started`) and permanent **How It Works & Support** guide with FAQ and tutorial replay. |
| **Shared Backend** | Python + SQLite shared backend (`server/app.py`) with server-side RBAC. |

---

## End Users

- **Residents (Apartment Owners & Rental Families)** — view permitted directory details, rate & call verified service providers, submit/track complaints, read announcements, and dial emergency help.
- **Apartment Owners / Coordinators** — all resident capabilities plus reviewing complaints, assigning suitable service providers, and updating resolution status.
- **Administrators** — full control over building/flat owner details, rental families, provider verification, announcements, user role assignments, backups, and data exports.

---

## Technologies

- **Frontend**: HTML5, CSS3 (design tokens, Grid/Flexbox, responsive gradients), Vanilla JavaScript (zero build step, works offline via `localStorage` and syncs online via REST API).
- **Backend & Shared Database**: Python 3.13 standard library (`ThreadingHTTPServer`, `sqlite3`, `hashlib.pbkdf2_hmac`, `hmac.compare_digest`, `secrets`) — zero external `pip` dependencies.
- **Android Packaging**: Native Android WebView project (`android/`, `compileSdk 34`, `minSdk 24`, Gradle `8.2.1`, OpenJDK `17`).
- **Verification**: Python static auditor + Node.js runtime test suite (32/32 tests) + Python HTTP/SQLite backend integration test suite (9/9 tests).

---

## Technical Flow

```mermaid
flowchart LR
  subgraph Clients
    W["Desktop / Mobile Browser"]
    A["Android App"]
  end

  subgraph Server["server/app.py"]
    S["Static Web"]
    API["REST API + Server RBAC"]
    AUTH["PBKDF2-SHA-256 + Sessions"]
  end

  DB[("SQLite DB\nusers · sessions · app_state · audit_log")]

  W --> S
  W --> API
  A --> S
  A --> API
  API --> AUTH
  AUTH --> DB
  API --> DB
```

1. **First Load & Onboarding**: Displays the 6-step welcome tutorial on first open (`Skip` / `Get Started`). Probes `GET /api/health` to connect to the shared SQLite backend when available, or operates offline via `localStorage`.
2. **Authentication & Fixed Location**: Users sign in or register against `/api/auth/*` with location permanently locked to **Coimbatore → Senjerimalai**. Passwords use salted PBKDF2-HMAC-SHA-256 (`120,000` iterations on server), expiring hashed bearer sessions, and 5-attempt lockout. Self-registration assigns the `Resident` role.
3. **Role-Enforced Directory & Privacy Sync**: `GET /api/state` strips private resident phone fields for non-admins. `PUT /api/state` enforces role permissions (`admin` manages all records, `coordinator` manages issues/notifications/reviews, `resident` submits own issues and marks own notifications read).
4. **Verified Provider Calling & Ratings**: Both frontend (`UI.isVerifiedProvider`) and backend (`sanitize_providers`) prevent blank or `00000` placeholder numbers from being verified. Sample ratings remain tagged **Demo Data** until real residents submit reviews.
5. **Issue & Complaint Lifecycle**: Resident submits issue (optional photo upload `≤ 2 MB`) → unique `CMP-YYYY-XXXX` ID generated → Coordinator/Admin notified → Provider assigned & status updated across `Submitted → Under Review → Provider Assigned → In Progress → Resolved` → Resident notified on every status change.
6. **Announcements & Emergency Help**: Administrators publish and pin community notices (broadcast notifications to all users). Emergency Help provides direct one-tap access to `112`, `108`, `101`, and `100`.

---

## Project Structure

```text
├── index.html          # Responsive app shell, sidebar, topbar, bottom nav, modals & tutorial
├── css/
│   ├── tokens.css      # Blue-and-white palette, gradients, typography & spacing tokens
│   ├── base.css        # Layout shell, sidebar, topbar & mobile bottom nav
│   └── components.css  # Cards, grids, tables, forms, stepper, call portal, SOS & tutorial
├── js/
│   ├── seed-data.js    # Fixed location, 3 buildings (30 flats), rental (6), 7 categories (36 providers)
│   ├── api.js          # Shared SQLite backend REST client & auto-detection
│   ├── store.js        # State management, CRUD, filtering, CSV/JSON backup & server sync
│   ├── auth.js         # Registration, login, PBKDF2/salted SHA-256 hashing & RBAC
│   ├── ui.js           # XSS escaping, SVG icons, star ratings, verification guard & modals
│   ├── views.js        # All page renderers, forms, tutorial & How It Works guide
│   └── app.js          # Hash router, event delegation, polling sync & live badges
├── server/
│   └── app.py          # Shared SQLite backend & static web server
└── android/            # Native Android WebView project
```
