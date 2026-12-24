/* Connecta – Optional Shared SQLite Backend Sync Client (Prompt 25)
 * Auto-detects when served from server/app.py (HTTP /api/health).
 * Seamlessly falls back to offline localStorage on file:// or static GitHub Pages.
 */
(function (global) {
  'use strict';

  global.Connecta = global.Connecta || {};

  var TOKEN_KEY = 'connecta_api_token_v1';
  var state = {
    online: false,
    checked: false,
    baseUrl: ''
  };

  function isHttpOrigin() {
    return global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
  }

  function getToken() {
    try {
      return global.localStorage.getItem(TOKEN_KEY) || global.sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (err) {
      return '';
    }
  }

  function setToken(token, remember) {
    try {
      global.localStorage.removeItem(TOKEN_KEY);
      global.sessionStorage.removeItem(TOKEN_KEY);
      if (token) {
        if (remember) global.localStorage.setItem(TOKEN_KEY, token);
        else global.sessionStorage.setItem(TOKEN_KEY, token);
      }
    } catch (err) { /* ignore */ }
  }

  function request(path, options) {
    options = options || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    var token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    return global.fetch(state.baseUrl + path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (resp) {
      return resp.json().catch(function () { return { ok: false, error: 'Invalid server response.' }; }).then(function (json) {
        json._status = resp.status;
        return json;
      });
    });
  }

  function probe() {
    if (!isHttpOrigin() || typeof global.fetch !== 'function') {
      state.checked = true;
      state.online = false;
      return Promise.resolve(false);
    }
    return global.fetch('/api/health', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        state.checked = true;
        state.online = Boolean(data && data.ok && data.backend === 'sqlite');
        state.baseUrl = '';
        return state.online;
      })
      .catch(function () {
        state.checked = true;
        state.online = false;
        return false;
      });
  }

  global.Connecta.API = {
    probe: probe,
    isOnline: function () { return state.online; },
    getToken: getToken,
    setToken: setToken,
    get: function (path) { return request(path, { method: 'GET' }); },
    post: function (path, body) { return request(path, { method: 'POST', body: body }); },
    put: function (path, body) { return request(path, { method: 'PUT', body: body }); },
    patch: function (path, body) { return request(path, { method: 'PATCH', body: body }); },
    del: function (path) { return request(path, { method: 'DELETE' }); }
  };
})(window);
