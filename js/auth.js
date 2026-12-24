/* Connecta – Authentication, Password Hashing & Role-Based Access Control (Prompt 4)
 * Community location is permanently bound to Connecta.FIXED_LOCATION (Coimbatore -> Senjerimalai).
 * Uses Web Crypto PBKDF2-SHA-256 with per-user random salt when available, and a salted
 * iterative pure-JS SHA-256 fallback for insecure HTTP / older contexts (never plaintext).
 * Note: Browser-side storage supports local testing; server-side auth & shared DB follow in Prompt 25.
 */
(function (global) {
  'use strict';

  global.Connecta = global.Connecta || {};

  var USERS_KEY = 'connecta_users_v1';
  var SESSION_KEY = 'connecta_session_v1';
  var LOCKOUT_KEY = 'connecta_auth_lockout_v1';
  var MAX_ATTEMPTS = 5;
  var LOCKOUT_MS = 30 * 1000;
  var SESSION_TTL_MS = 24 * 60 * 60 * 1000;

  var ROLES = {
    resident: {
      id: 'resident',
      label: 'Resident',
      badgeClass: 'badge-info',
      description: 'View permitted community directory, local services, emergency contacts, and track issues.',
      permissions: ['view:app', 'view:directory', 'view:services', 'view:emergency', 'view:streets', 'submit:issue', 'rate:provider']
    },
    coordinator: {
      id: 'coordinator',
      label: 'Owner / Coordinator',
      badgeClass: 'badge-accent',
      description: 'Apartment owner or coordinator: review resident complaints and assign service providers.',
      permissions: ['view:app', 'view:directory', 'view:services', 'view:emergency', 'view:streets', 'submit:issue', 'rate:provider', 'manage:complaints']
    },
    admin: {
      id: 'admin',
      label: 'Administrator',
      badgeClass: 'badge-primary',
      description: 'Full community management access: records, provider verification, announcements, and user roles.',
      permissions: ['*']
    }
  };

  var DEMO_ACCOUNTS = [
    {
      id: 'usr-demo-admin',
      name: 'Demo Administrator',
      email: 'admin@senjerimalai.local',
      unitRef: 'Admin Office',
      role: 'admin',
      demoPass: 'Admin@2026'
    },
    {
      id: 'usr-demo-coord',
      name: 'Demo Owner / Coordinator',
      email: 'coordinator@senjerimalai.local',
      unitRef: 'B1-101',
      role: 'coordinator',
      demoPass: 'Coord@2026'
    },
    {
      id: 'usr-demo-resident',
      name: 'Demo Resident',
      email: 'resident@senjerimalai.local',
      unitRef: 'B1-102',
      role: 'resident',
      demoPass: 'Resident@2026'
    }
  ];

  var listeners = [];
  var memUsers = null;
  var memSession = null;
  var memLockout = { count: 0, lockedUntil: 0 };
  var serverUser = null;
  var serverUsersCache = [];
  var readyPromise = null;

  function apiOnline() {
    return Boolean(global.Connecta.API && global.Connecta.API.isOnline());
  }

  function refreshServerUsers() {
    if (!apiOnline() || !serverUser || serverUser.role !== 'admin') return Promise.resolve([]);
    return global.Connecta.API.get('/api/users').then(function (res) {
      if (res && res.ok && Array.isArray(res.users)) {
        serverUsersCache = res.users.map(sanitizeUser);
      }
      return serverUsersCache;
    }).catch(function () { return serverUsersCache; });
  }

  function storageOk() {
    try {
      var k = '__connecta_auth_probe__';
      global.localStorage.setItem(k, '1');
      global.localStorage.removeItem(k);
      return true;
    } catch (err) {
      return false;
    }
  }

  function hasLocalStorage() {
    return storageOk();
  }

  function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function sanitizeUser(u) {
    if (!u) return null;
    var fixed = global.Connecta.FIXED_LOCATION;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      unitRef: u.unitRef || '',
      role: ROLES[u.role] ? u.role : 'resident',
      locationLabel: fixed ? fixed.label : 'Coimbatore → Senjerimalai',
      isDemo: Boolean(u.isDemo),
      createdAt: u.createdAt
    };
  }

  function notify() {
    var user = getCurrentUser();
    listeners.forEach(function (fn) {
      try { fn(user); } catch (err) { /* ignore */ }
    });
  }

  /* ---- Random Salt & Cryptographic Hashing ---- */
  function generateHex(byteLen) {
    var arr = new Uint8Array(byteLen);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (var i = 0; i < byteLen; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(arr).map(function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }

  function bytesToHex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }

  function hexToBytes(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return out;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    var utf8 = unescape(encodeURIComponent(str));
    var out = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i);
    return out;
  }

  // Compact pure-JS SHA-256 fallback (for environments without crypto.subtle)
  function sha256Hex(message) {
    function rrot(n, x) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = Array.from(utf8Bytes(message));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    var high = Math.floor(bitLen / 0x100000000);
    var low = bitLen >>> 0;
    bytes.push((high >>> 24) & 255,(high >>> 16) & 255,(high >>> 8) & 255,high & 255);
    bytes.push((low >>> 24) & 255,(low >>> 16) & 255,(low >>> 8) & 255,low & 255);
    var w = new Array(64);
    for (var i = 0; i < bytes.length; i += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (bytes[i+t*4]<<24)|(bytes[i+t*4+1]<<16)|(bytes[i+t*4+2]<<8)|bytes[i+t*4+3];
      }
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = rrot(7,w[t2-15])^rrot(18,w[t2-15])^(w[t2-15]>>>3);
        var s1 = rrot(17,w[t2-2])^rrot(19,w[t2-2])^(w[t2-2]>>>10);
        w[t2] = (w[t2-16]+s0+w[t2-7]+s1)|0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (var j = 0; j < 64; j++) {
        var S1 = rrot(6,e)^rrot(11,e)^rrot(25,e);
        var ch = (e&f)^((~e)&g);
        var t1 = (h+S1+ch+K[j]+w[j])|0;
        var S0 = rrot(2,a)^rrot(13,a)^rrot(22,a);
        var maj = (a&b)^(a&c)^(b&c);
        var t2v = (S0+maj)|0;
        h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2v)|0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0;
      H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }

  function hashPassword(password, saltHex, algoHint) {
    var canSubtle = Boolean(global.crypto && global.crypto.subtle && global.crypto.subtle.importKey);
    var usePbkdf2 = algoHint ? algoHint === 'pbkdf2' : canSubtle;
    if (usePbkdf2 && canSubtle) {
      return global.crypto.subtle.importKey(
        'raw', utf8Bytes(password), { name: 'PBKDF2' }, false, ['deriveBits']
      ).then(function (key) {
        return global.crypto.subtle.deriveBits(
          { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: 60000, hash: 'SHA-256' },
          key,
          256
        );
      }).then(function (bits) {
        return { algo: 'pbkdf2', salt: saltHex, hash: bytesToHex(bits) };
      });
    }
    // Iterative salted SHA-256 fallback (never stores plaintext)
    var acc = saltHex + ':' + password;
    for (var i = 0; i < 600; i++) {
      acc = sha256Hex(acc + ':' + saltHex + ':' + i);
    }
    return Promise.resolve({ algo: 'sha256-iter', salt: saltHex, hash: acc });
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  /* ---- Storage Helpers ---- */
  function readUsers() {
    if (memUsers) return memUsers;
    if (hasLocalStorage()) {
      try {
        var raw = global.localStorage.getItem(USERS_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            memUsers = parsed;
            return memUsers;
          }
        }
      } catch (err) { /* ignore */ }
    }
    return null;
  }

  function writeUsers(list) {
    memUsers = list;
    if (hasLocalStorage()) {
      try {
        global.localStorage.setItem(USERS_KEY, JSON.stringify(list));
      } catch (err) { /* ignore */ }
    }
  }

  function readSession() {
    if (memSession) {
      if (Date.now() > memSession.expiresAt) {
        clearSession();
        return null;
      }
      return memSession;
    }
    var stores = [];
    if (hasLocalStorage()) stores.push(global.localStorage);
    try {
      if (global.sessionStorage) stores.push(global.sessionStorage);
    } catch (err) { /* ignore */ }

    for (var i = 0; i < stores.length; i++) {
      try {
        var raw = stores[i].getItem(SESSION_KEY);
        if (!raw) continue;
        var parsed = JSON.parse(raw);
        if (!parsed || !parsed.userId || Date.now() > (parsed.expiresAt || 0)) {
          stores[i].removeItem(SESSION_KEY);
          continue;
        }
        memSession = parsed;
        return parsed;
      } catch (err) { /* ignore */ }
    }
    return null;
  }

  function writeSession(userId, remember) {
    var session = {
      token: generateHex(16),
      userId: userId,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS
    };
    memSession = session;
    clearStorageSessionOnly();
    try {
      if (remember && hasLocalStorage()) {
        global.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else if (global.sessionStorage) {
        global.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
    } catch (err) { /* ignore */ }
  }

  function clearStorageSessionOnly() {
    if (hasLocalStorage()) {
      try { global.localStorage.removeItem(SESSION_KEY); } catch (err) { /* ignore */ }
    }
    try {
      if (global.sessionStorage) global.sessionStorage.removeItem(SESSION_KEY);
    } catch (err) { /* ignore */ }
  }

  function clearSession() {
    memSession = null;
    clearStorageSessionOnly();
  }

  function readLockout() {
    if (hasLocalStorage()) {
      try {
        var raw = global.localStorage.getItem(LOCKOUT_KEY);
        if (raw) return JSON.parse(raw);
      } catch (err) { /* ignore */ }
    }
    return memLockout;
  }

  function writeLockout(obj) {
    memLockout = obj;
    if (hasLocalStorage()) {
      try { global.localStorage.setItem(LOCKOUT_KEY, JSON.stringify(obj)); } catch (err) { /* ignore */ }
    }
  }

  function ensureReady() {
    if (readyPromise) return readyPromise;
    var probeTask = (global.Connecta.API && global.Connecta.API.probe)
      ? global.Connecta.API.probe()
      : Promise.resolve(false);

    readyPromise = probeTask.then(function (online) {
      if (online) {
        if (global.Connecta.API.getToken()) {
          return global.Connecta.API.get('/api/auth/me').then(function (res) {
            if (res && res.ok && res.user) {
              serverUser = sanitizeUser(res.user);
              return refreshServerUsers().then(function () { return true; });
            }
            global.Connecta.API.setToken('', false);
            serverUser = null;
            return true;
          }).catch(function () { return true; });
        }
        return true;
      }

      var existing = readUsers();
      if (existing && existing.length > 0) return true;
      var fixed = global.Connecta.FIXED_LOCATION;
      var createdAt = new Date().toISOString();
      return Promise.all(
        DEMO_ACCOUNTS.map(function (acc) {
          var salt = generateHex(16);
          return hashPassword(acc.demoPass, salt).then(function (digest) {
            return {
              id: acc.id,
              name: acc.name,
              email: acc.email,
              unitRef: acc.unitRef,
              role: acc.role,
              locationLabel: fixed ? fixed.label : 'Coimbatore → Senjerimalai',
              isDemo: true,
              createdAt: createdAt,
              passwordAlgo: digest.algo,
              passwordSalt: digest.salt,
              passwordHash: digest.hash
            };
          });
        })
      ).then(function (seeded) {
        writeUsers(seeded);
        return true;
      });
    });
    return readyPromise;
  }

  /* ---- Public API ---- */
  function getCurrentUser() {
    if (apiOnline()) return serverUser ? clone(serverUser) : null;
    var session = readSession();
    if (!session) return null;
    var users = readUsers() || [];
    var found = users.find(function (u) { return u.id === session.userId; });
    return sanitizeUser(found);
  }

  function isAuthenticated() {
    return Boolean(getCurrentUser());
  }

  function getRoleMeta(roleId) {
    return ROLES[roleId] || ROLES.resident;
  }

  function can(permission) {
    var user = getCurrentUser();
    if (!user) return false;
    var meta = getRoleMeta(user.role);
    if (meta.permissions.indexOf('*') !== -1) return true;
    return meta.permissions.indexOf(permission) !== -1;
  }

  function isAdmin() {
    var user = getCurrentUser();
    return Boolean(user && user.role === 'admin');
  }

  function isCoordinatorOrAdmin() {
    var user = getCurrentUser();
    return Boolean(user && (user.role === 'coordinator' || user.role === 'admin'));
  }

  function evaluatePasswordStrength(password) {
    var pw = String(password || '');
    var score = 0;
    if (pw.length >= 8) score += 1;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;
    if (pw.length < 8) return { level: 'weak', label: 'Too short (min 8 chars)', score: 0 };
    if (score <= 2) return { level: 'weak', label: 'Weak', score: score };
    if (score === 3) return { level: 'medium', label: 'Medium', score: score };
    return { level: 'strong', label: 'Strong', score: score };
  }

  function register(opts) {
    return ensureReady().then(function () {
      if (apiOnline()) {
        return global.Connecta.API.post('/api/auth/register', opts).then(function (res) {
          if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Registration failed.' };
          global.Connecta.API.setToken(res.token, true);
          serverUser = sanitizeUser(res.user);
          notify();
          return { ok: true, user: clone(serverUser) };
        });
      }
      var name = String(opts.name || '').trim();
      var email = normalizeEmail(opts.email);
      var unitRef = String(opts.unitRef || '').trim();
      var password = String(opts.password || '');
      var confirmPassword = String(opts.confirmPassword || '');

      if (!name || name.length < 2) return { ok: false, error: 'Enter your full name (at least 2 characters).' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
      if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters long.' };
      if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return { ok: false, error: 'Password must include both letters and numbers.' };
      }
      if (password !== confirmPassword) return { ok: false, error: 'Passwords do not match.' };

      var users = readUsers() || [];
      if (users.some(function (u) { return normalizeEmail(u.email) === email; })) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      var salt = generateHex(16);
      return hashPassword(password, salt).then(function (digest) {
        var fixed = global.Connecta.FIXED_LOCATION;
        // Self-registration strictly assigns lowest-privilege 'resident' role
        var user = {
          id: 'usr-' + Date.now().toString(36) + '-' + generateHex(3),
          name: name,
          email: email,
          unitRef: unitRef,
          role: 'resident',
          locationLabel: fixed ? fixed.label : 'Coimbatore → Senjerimalai',
          isDemo: false,
          createdAt: new Date().toISOString(),
          passwordAlgo: digest.algo,
          passwordSalt: digest.salt,
          passwordHash: digest.hash
        };
        users.push(user);
        writeUsers(users);
        writeSession(user.id, true);
        notify();
        return { ok: true, user: sanitizeUser(user) };
      });
    });
  }

  function login(emailRaw, passwordRaw, remember) {
    return ensureReady().then(function () {
      if (apiOnline()) {
        return global.Connecta.API.post('/api/auth/login', { email: emailRaw, password: passwordRaw }).then(function (res) {
          if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Sign in failed.' };
          global.Connecta.API.setToken(res.token, Boolean(remember));
          serverUser = sanitizeUser(res.user);
          return refreshServerUsers().then(function () {
            notify();
            return { ok: true, user: clone(serverUser) };
          });
        });
      }
      var lock = readLockout();
      if (lock && lock.lockedUntil && Date.now() < lock.lockedUntil) {
        var waitSec = Math.ceil((lock.lockedUntil - Date.now()) / 1000);
        return { ok: false, error: 'Too many failed attempts. Try again in ' + waitSec + ' seconds.' };
      }

      var email = normalizeEmail(emailRaw);
      var password = String(passwordRaw || '');
      if (!email || !password) {
        return { ok: false, error: 'Enter both email address and password.' };
      }

      var users = readUsers() || [];
      var user = users.find(function (u) { return normalizeEmail(u.email) === email; });
      if (!user) {
        recordFailedAttempt(lock);
        return { ok: false, error: 'Invalid email or password.' };
      }

      return hashPassword(password, user.passwordSalt, user.passwordAlgo).then(function (digest) {
        if (!constantTimeEqual(digest.hash, user.passwordHash)) {
          recordFailedAttempt(lock);
          return { ok: false, error: 'Invalid email or password.' };
        }
        writeLockout({ count: 0, lockedUntil: 0 });
        writeSession(user.id, Boolean(remember));
        notify();
        return { ok: true, user: sanitizeUser(user) };
      });
    });
  }

  function recordFailedAttempt(lock) {
    var count = (lock && lock.count ? lock.count : 0) + 1;
    if (count >= MAX_ATTEMPTS) {
      writeLockout({ count: 0, lockedUntil: Date.now() + LOCKOUT_MS });
    } else {
      writeLockout({ count: count, lockedUntil: 0 });
    }
  }

  function logout() {
    if (apiOnline()) {
      global.Connecta.API.post('/api/auth/logout', {}).catch(function () {});
      global.Connecta.API.setToken('', false);
      serverUser = null;
      serverUsersCache = [];
    }
    clearSession();
    notify();
  }

  function changePassword(currentPassword, newPassword, confirmPassword) {
    if (apiOnline()) {
      return global.Connecta.API.post('/api/auth/change-password', {
        currentPassword: currentPassword,
        newPassword: newPassword,
        confirmPassword: confirmPassword
      }).then(function (res) {
        return res && res.ok ? { ok: true } : { ok: false, error: (res && res.error) || 'Could not update password.' };
      });
    }
    var sessionUser = getCurrentUser();
    if (!sessionUser) return Promise.resolve({ ok: false, error: 'Not signed in.' });
    if (String(newPassword || '').length < 8) {
      return Promise.resolve({ ok: false, error: 'New password must be at least 8 characters long.' });
    }
    if (newPassword !== confirmPassword) {
      return Promise.resolve({ ok: false, error: 'New passwords do not match.' });
    }
    var users = readUsers() || [];
    var record = users.find(function (u) { return u.id === sessionUser.id; });
    if (!record) return Promise.resolve({ ok: false, error: 'User account not found.' });

    return hashPassword(currentPassword, record.passwordSalt, record.passwordAlgo).then(function (check) {
      if (!constantTimeEqual(check.hash, record.passwordHash)) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      var newSalt = generateHex(16);
      return hashPassword(newPassword, newSalt).then(function (updated) {
        record.passwordAlgo = updated.algo;
        record.passwordSalt = updated.salt;
        record.passwordHash = updated.hash;
        writeUsers(users);
        return { ok: true };
      });
    });
  }

  function listUsers() {
    if (!isAdmin()) return [];
    if (apiOnline()) return clone(serverUsersCache);
    return (readUsers() || []).map(sanitizeUser);
  }

  function updateUserRole(userId, nextRole) {
    if (!isAdmin()) return { ok: false, error: 'Administrator permission required.' };
    if (!ROLES[nextRole]) return { ok: false, error: 'Invalid role selected.' };
    var current = getCurrentUser();
    if (current && current.id === userId && nextRole !== 'admin') {
      return { ok: false, error: 'You cannot remove your own Administrator role.' };
    }
    if (apiOnline()) {
      var cached = serverUsersCache.find(function (u) { return u.id === userId; });
      if (cached) cached.role = nextRole;
      global.Connecta.API.patch('/api/users/' + encodeURIComponent(userId) + '/role', { role: nextRole })
        .then(function () { return refreshServerUsers(); })
        .then(function () { notify(); });
      return { ok: true, user: cached ? clone(cached) : { id: userId, name: 'User', role: nextRole } };
    }
    var users = readUsers() || [];
    var target = users.find(function (u) { return u.id === userId; });
    if (!target) return { ok: false, error: 'Account not found.' };
    target.role = nextRole;
    writeUsers(users);
    notify();
    return { ok: true, user: sanitizeUser(target) };
  }

  function deleteUser(userId) {
    if (!isAdmin()) return { ok: false, error: 'Administrator permission required.' };
    var current = getCurrentUser();
    if (current && current.id === userId) {
      return { ok: false, error: 'You cannot delete the currently signed-in account.' };
    }
    if (apiOnline()) {
      serverUsersCache = serverUsersCache.filter(function (u) { return u.id !== userId; });
      global.Connecta.API.del('/api/users/' + encodeURIComponent(userId))
        .then(function () { return refreshServerUsers(); })
        .then(function () { notify(); });
      return { ok: true };
    }
    var users = readUsers() || [];
    var next = users.filter(function (u) { return u.id !== userId; });
    if (next.length === users.length) return { ok: false, error: 'Account not found.' };
    writeUsers(next);
    notify();
    return { ok: true };
  }

  function getDemoAccountHints() {
    return clone(DEMO_ACCOUNTS).map(function (a) {
      return {
        name: a.name,
        email: a.email,
        role: a.role,
        roleLabel: getRoleMeta(a.role).label,
        demoPass: a.demoPass
      };
    });
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (l) { return l !== fn; });
    };
  }

  global.Connecta.Auth = {
    ROLES: ROLES,
    USERS_KEY: USERS_KEY,
    SESSION_KEY: SESSION_KEY,
    init: ensureReady,
    subscribe: subscribe,
    getCurrentUser: getCurrentUser,
    isAuthenticated: isAuthenticated,
    getRoleMeta: getRoleMeta,
    can: can,
    isAdmin: isAdmin,
    isCoordinatorOrAdmin: isCoordinatorOrAdmin,
    evaluatePasswordStrength: evaluatePasswordStrength,
    register: register,
    login: login,
    logout: logout,
    changePassword: changePassword,
    listUsers: listUsers,
    updateUserRole: updateUserRole,
    deleteUser: deleteUser,
    getDemoAccountHints: getDemoAccountHints
  };
})(window);
