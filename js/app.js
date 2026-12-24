/* Connecta – Application Controller, Hash Router & Event Delegation */
(function (global) {
  'use strict';

  var Store = global.Connecta.Store;
  var Auth = global.Connecta.Auth;
  var UI = global.Connecta.UI;
  var Views = global.Connecta.Views;

  var VIEW_LABELS = {
    home: 'Overview',
    residents: 'Residents Directory',
    apartments: 'Apartment Structure',
    rentals: 'Rental Building',
    streets: 'Streets & Blocks',
    'call-portal': 'Call Portal',
    services: 'Local Services',
    issues: 'Issue Portal',
    announcements: 'Announcements',
    emergency: 'Emergency & Civic',
    'how-it-works': 'How It Works & Support',
    manage: 'Manage Data'
  };

  var VALID_VIEWS = Object.keys(VIEW_LABELS);

  var TUTORIAL_KEY = 'connecta_tutorial_seen_v1';
  var tutorialOverlayEl;
  var tutorialStep = 0;

  var appState = {
    view: 'home',
    authMode: 'login',
    globalQuery: '',
    aptBuildingFilter: 'all',
    callPortalCategoryId: 'all',
    issueStatusFilter: 'all',
    issueTrackQuery: '',
    announcementCategory: 'all',
    residentFilters: {
      dirQuery: '',
      dirBuilding: 'all',
      dirType: 'all',
      dirViewMode: 'grid',
      query: '',
      street: 'all',
      householdType: 'all',
      status: 'all',
      role: 'all',
      sort: 'name-asc',
      viewMode: 'grid'
    },
    serviceFilters: {
      providerCategoryId: 'all',
      providerQuery: '',
      query: '',
      category: 'all'
    },
    emergencyFilters: {
      query: '',
      category: 'all'
    }
  };

  var mainEl;
  var globalSearchInput;
  var globalSearchClear;
  var topbarViewLabel;
  var importInput;
  var authScreenEl;
  var appShellEl;
  var bottomNavEl;

  function init() {
    mainEl = document.getElementById('main-content');
    globalSearchInput = document.getElementById('global-search-input');
    globalSearchClear = document.getElementById('global-search-clear');
    topbarViewLabel = document.getElementById('topbar-view-label');
    importInput = document.getElementById('import-file-input');
    authScreenEl = document.getElementById('auth-screen');
    tutorialOverlayEl = document.getElementById('tutorial-overlay');
    appShellEl = document.querySelector('.app-shell');
    bottomNavEl = document.querySelector('.bottom-nav');

    UI.hydrateIcons(document);
    updateStorageStatus();

    appState.view = readHashView();
    bindEvents();

    Store.subscribe(function () {
      updateNavBadges();
      if (Auth.isAuthenticated()) render();
    });

    Auth.subscribe(function () {
      syncAuthGate();
    });

    Auth.init().then(function () {
      updateStorageStatus();
      updateNavBadges();
      syncAuthGate();
      maybeShowTutorial();
      if (global.Connecta.API && global.Connecta.API.isOnline()) {
        setInterval(function () {
          if (Auth.isAuthenticated() && !document.hidden) {
            Store.syncFromServer(Auth.isAdmin());
          }
        }, 12000);
      }
    });
  }

  function hasSeenTutorial() {
    try {
      return global.localStorage.getItem(TUTORIAL_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function markTutorialSeen() {
    try {
      global.localStorage.setItem(TUTORIAL_KEY, '1');
    } catch (err) { /* ignore */ }
  }

  function maybeShowTutorial() {
    if (!hasSeenTutorial()) {
      openTutorial(0);
    }
  }

  function openTutorial(startIndex) {
    if (!tutorialOverlayEl) return;
    tutorialStep = Number(startIndex) || 0;
    tutorialOverlayEl.hidden = false;
    renderTutorialStep();
  }

  function closeTutorial() {
    if (!tutorialOverlayEl) return;
    markTutorialSeen();
    tutorialOverlayEl.hidden = true;
    tutorialOverlayEl.innerHTML = '';
  }

  function renderTutorialStep() {
    if (!tutorialOverlayEl) return;
    tutorialOverlayEl.innerHTML = Views.renderTutorialCard(tutorialStep);
    UI.hydrateIcons(tutorialOverlayEl);

    var skipBtn = document.getElementById('tut-skip-btn');
    var startBtn = document.getElementById('tut-start-btn');
    var nextBtn = document.getElementById('tut-next-btn');
    var prevBtn = document.getElementById('tut-prev-btn');
    if (skipBtn) skipBtn.addEventListener('click', closeTutorial);
    if (startBtn) startBtn.addEventListener('click', closeTutorial);
    if (nextBtn) nextBtn.addEventListener('click', function () {
      tutorialStep = Math.min(Views.TUTORIAL_STEPS.length - 1, tutorialStep + 1);
      renderTutorialStep();
    });
    if (prevBtn) prevBtn.addEventListener('click', function () {
      tutorialStep = Math.max(0, tutorialStep - 1);
      renderTutorialStep();
    });
    tutorialOverlayEl.querySelectorAll('[data-tut-step]').forEach(function (dot) {
      dot.addEventListener('click', function () {
        tutorialStep = parseInt(dot.getAttribute('data-tut-step'), 10) || 0;
        renderTutorialStep();
      });
    });
  }

  function syncAuthGate() {
    var user = Auth.getCurrentUser();
    if (!user) {
      if (appShellEl) appShellEl.hidden = true;
      if (bottomNavEl) bottomNavEl.hidden = true;
      if (authScreenEl) {
        authScreenEl.hidden = false;
        renderAuth();
      }
      return;
    }

    if (authScreenEl) {
      authScreenEl.hidden = true;
      authScreenEl.innerHTML = '';
    }
    if (appShellEl) appShellEl.hidden = false;
    if (bottomNavEl) bottomNavEl.hidden = false;

    updateAccountChrome(user);
    updateStorageStatus();
    if (global.Connecta.API && global.Connecta.API.isOnline()) {
      Store.syncFromServer(user.role === 'admin');
    }
    updateNavBadges();
    render();
  }

  function syncTopbarAddVisibility() {
    var addBtn = document.getElementById('topbar-add-btn');
    if (!addBtn) return;
    // Prompt 11: no Add Member button on Home page or Directory portal; admin-only elsewhere
    var hideOnView = appState.view === 'home' || appState.view === 'residents' || Boolean(appState.globalQuery);
    addBtn.hidden = !Auth.isAdmin() || hideOnView;
  }

  function updateAccountChrome(user) {
    var roleMeta = Auth.getRoleMeta(user.role);
    syncTopbarAddVisibility();

    var topbarName = document.getElementById('topbar-user-name');
    if (topbarName) topbarName.textContent = user.name.split(/\s+/)[0];

    var card = document.getElementById('sidebar-account-card');
    if (card) {
      card.innerHTML =
        '<div class="avatar avatar-sm avatar-' + UI.avatarColor(user.name) + '">' + UI.escapeHtml(UI.initials(user.name)) + '</div>' +
        '<div class="account-meta">' +
        '<div class="account-name">' + UI.escapeHtml(user.name) + '</div>' +
        '<div class="account-role">' + UI.escapeHtml(roleMeta.label) + '</div>' +
        '</div>' +
        '<div class="account-actions">' +
        '<button type="button" class="account-icon-btn" data-action="open-account" title="Account &amp; password" aria-label="Account settings">' + UI.icon('key') + '</button>' +
        '<button type="button" class="account-icon-btn" data-action="logout" title="Sign out" aria-label="Sign out">' + UI.icon('logout') + '</button>' +
        '</div>';
    }
  }

  function renderAuth() {
    if (!authScreenEl) return;
    authScreenEl.innerHTML = Views.renderAuthScreen(appState.authMode);
    UI.hydrateIcons(authScreenEl);

    authScreenEl.querySelectorAll('[data-auth-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.authMode = btn.getAttribute('data-auth-tab');
        renderAuth();
      });
    });

    authScreenEl.querySelectorAll('[data-toggle-pw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = document.getElementById(btn.getAttribute('data-toggle-pw'));
        if (target) target.type = target.type === 'password' ? 'text' : 'password';
      });
    });

    authScreenEl.querySelectorAll('[data-fill-demo]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var emailEl = document.getElementById('login-email');
        var passEl = document.getElementById('login-password');
        if (emailEl) emailEl.value = btn.getAttribute('data-fill-demo') || '';
        if (passEl) passEl.value = btn.getAttribute('data-fill-pass') || '';
      });
    });

    var loginForm = document.getElementById('auth-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var errBox = document.getElementById('auth-form-error');
        errBox.hidden = true;
        Auth.login(
          document.getElementById('login-email').value,
          document.getElementById('login-password').value,
          document.getElementById('login-remember').checked
        ).then(function (res) {
          if (!res.ok) {
            errBox.textContent = res.error;
            errBox.hidden = false;
            return;
          }
          UI.showToast('Welcome, ' + res.user.name + ' (' + Auth.getRoleMeta(res.user.role).label + ')', 'success');
        });
      });
    }

    var regForm = document.getElementById('auth-register-form');
    if (regForm) {
      var pwInput = document.getElementById('reg-password');
      var fill = document.getElementById('reg-strength-fill');
      var lbl = document.getElementById('reg-strength-label');
      if (pwInput && fill && lbl) {
        pwInput.addEventListener('input', function () {
          var s = Auth.evaluatePasswordStrength(pwInput.value);
          fill.className = 'strength-fill ' + (pwInput.value ? s.level : '');
          lbl.textContent = pwInput.value ? s.label : 'Min 8 chars';
        });
      }
      regForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var errBox = document.getElementById('auth-form-error');
        errBox.hidden = true;
        Auth.register({
          name: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          unitRef: document.getElementById('reg-unit').value,
          password: document.getElementById('reg-password').value,
          confirmPassword: document.getElementById('reg-confirm').value
        }).then(function (res) {
          if (!res.ok) {
            errBox.textContent = res.error;
            errBox.hidden = false;
            return;
          }
          UI.showToast('Account created. Welcome to Connecta!', 'success');
        });
      });
    }
  }

  function readHashView() {
    var raw = (global.location.hash || '').replace(/^#/, '').trim();
    return VALID_VIEWS.indexOf(raw) !== -1 ? raw : 'home';
  }

  function navigate(view) {
    if (VALID_VIEWS.indexOf(view) === -1) view = 'home';
    appState.view = view;
    if (appState.globalQuery) {
      appState.globalQuery = '';
      globalSearchInput.value = '';
      globalSearchClear.hidden = true;
    }
    if (global.location.hash !== '#' + view) {
      global.location.hash = '#' + view;
    }
    render();
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateStorageStatus() {
    var statusEl = document.getElementById('sidebar-storage-status');
    if (!statusEl) return;
    if (global.Connecta.API && global.Connecta.API.isOnline()) {
      statusEl.textContent = 'Shared SQLite DB (Synced)';
    } else {
      statusEl.textContent = Store.isStorageAvailable()
        ? 'Offline-ready local storage'
        : 'Session memory mode';
    }
  }

  function updateNotifBadge() {
    var badge = document.getElementById('topbar-notif-count');
    if (!badge) return;
    var user = Auth.getCurrentUser();
    var count = user ? Store.getUnreadNotificationCount(user) : 0;
    badge.textContent = String(count > 99 ? '99+' : count);
    badge.hidden = count === 0;
  }

  function updateNavBadges() {
    var stats = Store.getStats();
    setText('nav-count-residents', stats.directoryCount);
    setText('nav-count-flats', stats.flatsCount);
    setText('nav-count-rentals', stats.rentalHousesCount);
    setText('nav-count-streets', stats.streetsCount);
    setText('nav-count-callcats', stats.serviceCategoriesCount);
    setText('nav-count-services', stats.providersCount);
    setText('nav-count-issues', stats.issuesCount);
    setText('nav-count-announcements', stats.announcementsCount);
    setText('nav-count-emergency', stats.emergencyCount);
    updateNotifBadge();
  }

  function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }

  function updateActiveNav() {
    var active = appState.globalQuery ? '' : appState.view;
    document.querySelectorAll('[data-view]').forEach(function (link) {
      if (link.tagName !== 'A') return;
      var isActive = link.getAttribute('data-view') === active;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (topbarViewLabel) {
      topbarViewLabel.textContent = appState.globalQuery
        ? 'Search Results'
        : VIEW_LABELS[appState.view] || 'Senjerimalai';
    }
  }

  function render() {
    // Preserve focus inside filter input during live typing
    var activeId = document.activeElement ? document.activeElement.id : '';
    var selStart = null;
    if (activeId && (activeId === 'dir-filter-query' || activeId === 'res-filter-query' || activeId === 'prv-filter-query' || activeId === 'srv-filter-query')) {
      try {
        selStart = document.activeElement.selectionStart;
      } catch (err) {
        selStart = null;
      }
    }

    var html = '';
    if (appState.globalQuery.trim()) {
      html = Views.renderGlobalSearch(appState.globalQuery.trim());
    } else if (appState.view === 'residents') {
      html = Views.renderResidents(appState.residentFilters);
    } else if (appState.view === 'apartments') {
      html = Views.renderApartments(appState.aptBuildingFilter);
    } else if (appState.view === 'rentals') {
      html = Views.renderRentals();
    } else if (appState.view === 'streets') {
      html = Views.renderStreets();
    } else if (appState.view === 'call-portal') {
      html = Views.renderCallPortal(appState.callPortalCategoryId);
    } else if (appState.view === 'services') {
      html = Views.renderServices(appState.serviceFilters);
    } else if (appState.view === 'issues') {
      html = Views.renderIssues(appState.issueStatusFilter, appState.issueTrackQuery);
    } else if (appState.view === 'announcements') {
      html = Views.renderAnnouncements(appState.announcementCategory);
    } else if (appState.view === 'emergency') {
      html = Views.renderEmergency(appState.emergencyFilters);
    } else if (appState.view === 'how-it-works') {
      html = Views.renderHowItWorks();
    } else if (appState.view === 'manage') {
      html = Views.renderManage();
    } else {
      html = Views.renderHome();
    }

    mainEl.innerHTML = html;
    UI.hydrateIcons(mainEl);
    updateActiveNav();
    syncTopbarAddVisibility();
    bindViewInputs();

    if (activeId && (activeId === 'dir-filter-query' || activeId === 'res-filter-query' || activeId === 'prv-filter-query' || activeId === 'srv-filter-query')) {
      var restored = document.getElementById(activeId);
      if (restored) {
        restored.focus();
        if (selStart != null && typeof restored.setSelectionRange === 'function') {
          try {
            restored.setSelectionRange(selStart, selStart);
          } catch (err) {
            // ignore
          }
        }
      }
    }
  }

  function bindViewInputs() {
    var dirQuery = document.getElementById('dir-filter-query');
    if (dirQuery) {
      dirQuery.addEventListener('input', function () {
        appState.residentFilters.dirQuery = dirQuery.value;
        render();
      });
    }
    bindSelect('dir-filter-building', function (v) { appState.residentFilters.dirBuilding = v; });
    bindSelect('dir-filter-type', function (v) { appState.residentFilters.dirType = v; });

    var resQuery = document.getElementById('res-filter-query');
    if (resQuery) {
      resQuery.addEventListener('input', function () {
        appState.residentFilters.query = resQuery.value;
        render();
      });
    }
    bindSelect('res-filter-street', function (v) { appState.residentFilters.street = v; });
    bindSelect('res-filter-type', function (v) { appState.residentFilters.householdType = v; });
    bindSelect('res-filter-status', function (v) { appState.residentFilters.status = v; });
    bindSelect('res-filter-role', function (v) { appState.residentFilters.role = v; });
    bindSelect('res-filter-sort', function (v) { appState.residentFilters.sort = v; });

    var prvQuery = document.getElementById('prv-filter-query');
    if (prvQuery) {
      prvQuery.addEventListener('input', function () {
        appState.serviceFilters.providerQuery = prvQuery.value;
        render();
      });
    }

    var srvQuery = document.getElementById('srv-filter-query');
    if (srvQuery) {
      srvQuery.addEventListener('input', function () {
        appState.serviceFilters.query = srvQuery.value;
        render();
      });
    }

    var trackForm = document.getElementById('issue-track-form');
    if (trackForm) {
      trackForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        appState.issueTrackQuery = (document.getElementById('iss-track-input').value || '').trim();
        render();
      });
    }

    var issForm = document.getElementById('issue-submit-form');
    if (issForm) {
      var photoInput = document.getElementById('iss-photo');
      var previewBox = document.getElementById('iss-photo-preview');
      var pendingPhoto = { dataUrl: '', name: '' };

      if (photoInput && previewBox) {
        photoInput.addEventListener('change', function () {
          var file = photoInput.files && photoInput.files[0];
          pendingPhoto = { dataUrl: '', name: '' };
          if (!file) { previewBox.hidden = true; previewBox.innerHTML = ''; return; }
          if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
            UI.showToast('Please select a JPG, PNG, or WebP image.', 'error');
            photoInput.value = '';
            return;
          }
          if (file.size > 2 * 1024 * 1024) {
            UI.showToast('Image must be 2 MB or smaller.', 'error');
            photoInput.value = '';
            return;
          }
          var reader = new FileReader();
          reader.onload = function () {
            pendingPhoto = { dataUrl: String(reader.result || ''), name: file.name };
            previewBox.hidden = false;
            previewBox.innerHTML =
              '<img src="' + UI.escapeHtml(pendingPhoto.dataUrl) + '" alt="Selected preview">' +
              '<div style="flex:1;font-size:var(--text-xs);">' + UI.escapeHtml(file.name) + '</div>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="iss-photo-remove">Remove</button>';
            previewBox.querySelector('#iss-photo-remove').addEventListener('click', function () {
              pendingPhoto = { dataUrl: '', name: '' };
              photoInput.value = '';
              previewBox.hidden = true;
              previewBox.innerHTML = '';
            });
          };
          reader.readAsDataURL(file);
        });
      }

      issForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var errBox = document.getElementById('issue-form-error');
        errBox.hidden = true;
        var title = document.getElementById('iss-title').value.trim();
        var desc = document.getElementById('iss-desc').value.trim();
        if (!title || !desc) {
          errBox.textContent = 'Enter both a short issue title and a clear description.';
          errBox.hidden = false;
          return;
        }
        var currentUser = Auth.getCurrentUser();
        var created = Store.addIssue({
          category: document.getElementById('iss-category').value,
          priority: document.getElementById('iss-priority').value,
          title: title,
          locationRef: document.getElementById('iss-location').value.trim(),
          description: desc,
          photoDataUrl: pendingPhoto.dataUrl,
          photoName: pendingPhoto.name,
          reportedById: currentUser ? currentUser.id : '',
          reportedByName: currentUser ? currentUser.name : 'Resident'
        });
        UI.showToast('Issue submitted! Complaint ID: ' + created.complaintId, 'success');
      });
    }

    document.querySelectorAll('[data-user-role-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var uid = sel.getAttribute('data-user-role-select');
        var res = Auth.updateUserRole(uid, sel.value);
        if (!res.ok) {
          UI.showToast(res.error, 'error');
        } else {
          UI.showToast('Updated role for ' + res.user.name + ' to ' + Auth.getRoleMeta(res.user.role).label, 'success');
        }
        render();
      });
    });
  }

  function bindSelect(id, setter) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', function () {
      setter(el.value);
      render();
    });
  }

  function bindEvents() {
    global.addEventListener('hashchange', function () {
      var target = readHashView();
      if (target !== appState.view || appState.globalQuery) {
        appState.view = target;
        appState.globalQuery = '';
        globalSearchInput.value = '';
        globalSearchClear.hidden = true;
        render();
      }
    });

    // Ensure clicking an already-active nav link still exits global search
    document.querySelectorAll('a[data-view]').forEach(function (link) {
      link.addEventListener('click', function (ev) {
        var targetView = link.getAttribute('data-view');
        if (targetView === appState.view && appState.globalQuery) {
          ev.preventDefault();
          clearGlobalSearch();
        }
      });
    });

    // Global search
    globalSearchInput.addEventListener('input', function () {
      appState.globalQuery = globalSearchInput.value;
      globalSearchClear.hidden = !globalSearchInput.value;
      render();
    });
    document.getElementById('global-search-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      appState.globalQuery = globalSearchInput.value;
      render();
    });
    globalSearchClear.addEventListener('click', clearGlobalSearch);

    // Topbar notification button
    var notifBtn = document.getElementById('topbar-notif-btn');
    if (notifBtn) {
      notifBtn.addEventListener('click', function () {
        Views.openNotificationsModal();
      });
    }

    // Topbar account button
    var accountBtn = document.getElementById('topbar-account-btn');
    if (accountBtn) {
      accountBtn.addEventListener('click', function () {
        Views.openAccountModal();
      });
    }

    // Topbar add button
    document.getElementById('topbar-add-btn').addEventListener('click', function () {
      if (!requireAdmin()) return;
      if (appState.globalQuery) {
        Views.openQuickAddChooser();
      } else if (appState.view === 'residents') {
        Views.openResidentForm(null);
      } else if (appState.view === 'services') {
        Views.openServiceForm(null);
      } else if (appState.view === 'emergency') {
        Views.openEmergencyForm(null);
      } else if (appState.view === 'streets') {
        Views.openStreetForm(null);
      } else {
        Views.openQuickAddChooser();
      }
    });

    // Modal close events
    document.getElementById('modal-close-btn').addEventListener('click', UI.closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', function (ev) {
      if (ev.target.id === 'modal-backdrop') UI.closeModal();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        UI.closeModal();
        return;
      }
      var tag = (ev.target && ev.target.tagName) || '';
      var inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (ev.key === '/' && !inField) {
        ev.preventDefault();
        globalSearchInput.focus();
      }
    });

    // Import JSON file handler
    importInput.addEventListener('change', function () {
      if (!requireAdmin()) {
        importInput.value = '';
        return;
      }
      var file = importInput.files && importInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var result = Store.importJSON(String(reader.result || ''));
        importInput.value = '';
        if (!result.ok) {
          UI.showToast(result.error, 'error');
          return;
        }
        UI.showToast('Imported ' + result.counts.residentsCount + ' residents and ' + result.counts.servicesCount + ' services', 'success');
      };
      reader.onerror = function () {
        importInput.value = '';
        UI.showToast('Could not read the selected file.', 'error');
      };
      reader.readAsText(file);
    });

    document.addEventListener('connecta:track-complaint', function (ev) {
      var code = ev.detail && ev.detail.code ? ev.detail.code : '';
      appState.issueTrackQuery = code;
      navigate('issues');
    });

    // Delegated click actions across the entire document
    document.addEventListener('click', handleDelegatedClick);
  }

  function clearGlobalSearch() {
    appState.globalQuery = '';
    globalSearchInput.value = '';
    globalSearchClear.hidden = true;
    render();
  }

  function requireAdmin() {
    if (!Auth.isAdmin()) {
      UI.showToast('Administrator permission required for this action.', 'error');
      return false;
    }
    return true;
  }

  function handleDelegatedClick(ev) {
    var trigger = ev.target.closest('[data-action]');
    if (!trigger) return;
    var action = trigger.getAttribute('data-action');
    var id = trigger.getAttribute('data-id');

    switch (action) {
      case 'open-account':
        Views.openAccountModal();
        break;
      case 'logout':
        Auth.logout();
        UI.showToast('Signed out of Connecta', 'info');
        break;
      case 'delete-user': {
        if (!requireAdmin()) break;
        var targetUser = Auth.listUsers().find(function (u) { return u.id === id; });
        if (targetUser) {
          UI.confirmDialog({
            title: 'Remove User Account',
            message: 'Remove account "' + targetUser.name + '" (' + targetUser.email + ')?',
            confirmLabel: 'Remove Account',
            onConfirm: function () {
              var res = Auth.deleteUser(targetUser.id);
              UI.showToast(res.ok ? 'Removed ' + targetUser.name : res.error, res.ok ? 'info' : 'error');
              render();
            }
          });
        }
        break;
      }
      case 'apt-filter':
        appState.aptBuildingFilter = trigger.getAttribute('data-building') || 'all';
        render();
        break;
      case 'view-flat':
        Views.openFlatModal(id);
        break;
      case 'edit-flat':
        if (!requireAdmin()) break;
        Views.openFlatEditForm(id);
        break;
      case 'view-rental':
        Views.openRentalHouseModal(id);
        break;
      case 'edit-rental':
        if (!requireAdmin()) break;
        Views.openRentalHouseEditForm(id);
        break;
      case 'nav':
        navigate(trigger.getAttribute('data-view'));
        break;
      case 'clear-global-search':
        clearGlobalSearch();
        break;
      case 'filter-street':
        appState.residentFilters.street = trigger.getAttribute('data-street') || 'all';
        appState.residentFilters.role = 'all';
        appState.residentFilters.status = 'all';
        appState.residentFilters.householdType = 'all';
        appState.residentFilters.query = '';
        navigate('residents');
        break;
      case 'filter-committee':
        appState.residentFilters.street = 'all';
        appState.residentFilters.householdType = 'all';
        appState.residentFilters.status = 'all';
        appState.residentFilters.role = '__committee__';
        appState.residentFilters.query = '';
        navigate('residents');
        break;
      case 'reset-resident-filters':
        appState.residentFilters.query = '';
        appState.residentFilters.street = 'all';
        appState.residentFilters.householdType = 'all';
        appState.residentFilters.status = 'all';
        appState.residentFilters.role = 'all';
        render();
        break;
      case 'set-dir-view':
        appState.residentFilters.dirViewMode = trigger.getAttribute('data-mode') || 'grid';
        render();
        break;
      case 'set-resident-view':
        appState.residentFilters.viewMode = trigger.getAttribute('data-mode') || 'grid';
        render();
        break;
      case 'open-item': {
        var type = trigger.getAttribute('data-type');
        if (type === 'resident') Views.openResidentProfile(id);
        else if (type === 'service') {
          var svc = Store.getById('services', id);
          if (svc && Auth.isAdmin()) Views.openServiceForm(svc);
          else if (svc) navigate('services');
        } else if (type === 'emergency') {
          var emg = Store.getById('emergency', id);
          if (emg && Auth.isAdmin()) Views.openEmergencyForm(emg);
          else if (emg) navigate('emergency');
        }
        break;
      }
      case 'new-resident':
        if (!requireAdmin()) break;
        Views.openResidentForm(null, trigger.getAttribute('data-street') || '');
        break;
      case 'view-resident':
        Views.openResidentProfile(id);
        break;
      case 'edit-resident':
        if (!requireAdmin()) break;
        Views.openResidentForm(Store.getById('residents', id));
        break;
      case 'delete-resident': {
        if (!requireAdmin()) break;
        var r = Store.getById('residents', id);
        if (r) Views.confirmDeleteResident(r);
        break;
      }
      case 'open-call-category':
        appState.callPortalCategoryId = trigger.getAttribute('data-cat-id') || 'all';
        render();
        global.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'back-call-portal':
        appState.callPortalCategoryId = 'all';
        render();
        break;
      case 'provider-cat':
        appState.serviceFilters.providerCategoryId = trigger.getAttribute('data-cat-id') || 'all';
        render();
        break;
      case 'view-provider':
        Views.openProviderProfileModal(id);
        break;
      case 'new-provider':
        if (!requireAdmin()) break;
        Views.openProviderEditForm(null);
        break;
      case 'edit-provider':
        if (!requireAdmin()) break;
        Views.openProviderEditForm(id);
        break;
      case 'delete-provider': {
        if (!requireAdmin()) break;
        var prv = Store.getProviderById(id);
        if (prv) {
          UI.confirmDialog({
            title: 'Delete Service Provider',
            message: 'Remove "' + prv.name + '" (' + prv.code + ') from service providers?',
            confirmLabel: 'Delete Provider',
            onConfirm: function () {
              Store.removeProvider(prv.id);
              UI.showToast('Removed ' + prv.name, 'info');
            }
          });
        }
        break;
      }
      case 'track-complaint':
        appState.issueTrackQuery = trigger.getAttribute('data-code') || '';
        render();
        global.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'clear-track-complaint':
        appState.issueTrackQuery = '';
        render();
        break;
      case 'issue-status-filter':
        appState.issueStatusFilter = trigger.getAttribute('data-status') || 'all';
        render();
        break;
      case 'manage-issue':
        if (!Auth.isCoordinatorOrAdmin()) {
          UI.showToast('Only Owners / Coordinators or Administrators can manage complaints.', 'error');
          break;
        }
        Views.openManageIssueModal(id);
        break;
      case 'open-tutorial':
        openTutorial(0);
        break;
      case 'ann-cat':
        appState.announcementCategory = trigger.getAttribute('data-category') || 'all';
        render();
        break;
      case 'new-announcement':
        if (!requireAdmin()) break;
        Views.openAnnouncementForm(null);
        break;
      case 'edit-announcement':
        if (!requireAdmin()) break;
        Views.openAnnouncementForm(id);
        break;
      case 'delete-announcement': {
        if (!requireAdmin()) break;
        var ann = Store.getAnnouncementById(id);
        if (ann) {
          UI.confirmDialog({
            title: 'Delete Announcement',
            message: 'Remove "' + ann.title + '"?',
            confirmLabel: 'Delete Notice',
            onConfirm: function () {
              Store.removeAnnouncement(ann.id);
              UI.showToast('Announcement removed', 'info');
            }
          });
        }
        break;
      }
      case 'service-cat':
        appState.serviceFilters.category = trigger.getAttribute('data-category') || 'all';
        render();
        break;
      case 'new-service':
        if (!requireAdmin()) break;
        Views.openServiceForm(null);
        break;
      case 'edit-service':
        if (!requireAdmin()) break;
        Views.openServiceForm(Store.getById('services', id));
        break;
      case 'delete-service': {
        if (!requireAdmin()) break;
        var s = Store.getById('services', id);
        if (s) {
          UI.confirmDialog({
            title: 'Delete Local Service',
            message: 'Remove "' + s.name + '" from Local Services?',
            confirmLabel: 'Delete Service',
            onConfirm: function () {
              Store.remove('services', s.id);
              UI.showToast('Removed ' + s.name, 'info');
            }
          });
        }
        break;
      }
      case 'emg-cat':
        appState.emergencyFilters.category = trigger.getAttribute('data-category') || 'all';
        render();
        break;
      case 'new-emergency':
        if (!requireAdmin()) break;
        Views.openEmergencyForm(null);
        break;
      case 'edit-emergency':
        if (!requireAdmin()) break;
        Views.openEmergencyForm(Store.getById('emergency', id));
        break;
      case 'delete-emergency': {
        if (!requireAdmin()) break;
        var e = Store.getById('emergency', id);
        if (e) {
          UI.confirmDialog({
            title: 'Delete Emergency Contact',
            message: 'Remove "' + e.name + '" from Emergency & Civic Contacts?',
            confirmLabel: 'Delete Contact',
            onConfirm: function () {
              Store.remove('emergency', e.id);
              UI.showToast('Removed ' + e.name, 'info');
            }
          });
        }
        break;
      }
      case 'new-street':
        if (!requireAdmin()) break;
        Views.openStreetForm(null);
        break;
      case 'edit-street':
        if (!requireAdmin()) break;
        Views.openStreetForm(Store.getById('streets', id));
        break;
      case 'delete-street': {
        if (!requireAdmin()) break;
        var st = Store.getById('streets', id);
        if (st) {
          UI.confirmDialog({
            title: 'Delete Street / Block',
            message: 'Remove "' + st.name + '" from managed streets? Residents already assigned to it will be kept under Unlisted.',
            confirmLabel: 'Delete Street',
            onConfirm: function () {
              Store.remove('streets', st.id);
              UI.showToast('Removed street ' + st.name, 'info');
            }
          });
        }
        break;
      }
      case 'copy':
        UI.copyText(trigger.getAttribute('data-value'), trigger.getAttribute('data-label') || 'Text');
        break;
      case 'export-csv':
        if (!requireAdmin()) break;
        UI.downloadFile('connecta-senjerimalai-residents.csv', Store.exportResidentsCSV(), 'text/csv;charset=utf-8');
        UI.showToast('Exported residents CSV', 'success');
        break;
      case 'export-json':
        if (!requireAdmin()) break;
        UI.downloadFile('connecta-senjerimalai-backup.json', Store.exportJSON(), 'application/json;charset=utf-8');
        UI.showToast('Saved full JSON backup', 'success');
        break;
      case 'import-json':
        if (!requireAdmin()) break;
        importInput.click();
        break;
      case 'reset-data':
        if (!requireAdmin()) break;
        UI.confirmDialog({
          title: 'Reset to Sample Directory',
          message: 'This replaces your current browser-stored directory data with the initial Senjerimalai sample dataset. Export a JSON backup first if you want to keep changes.',
          confirmLabel: 'Reset Data',
          onConfirm: function () {
            Store.resetToSeed();
            UI.showToast('Directory reset to sample data', 'info');
          }
        });
        break;
      default:
        break;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
