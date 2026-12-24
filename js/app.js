/* Connecta – Application Controller, Hash Router & Event Delegation */
(function (global) {
  'use strict';

  var Store = global.Connecta.Store;
  var UI = global.Connecta.UI;
  var Views = global.Connecta.Views;

  var VIEW_LABELS = {
    home: 'Overview',
    residents: 'Residents Directory',
    streets: 'Streets & Blocks',
    services: 'Local Services',
    emergency: 'Emergency & Civic',
    manage: 'Manage Data'
  };

  var VALID_VIEWS = Object.keys(VIEW_LABELS);

  var appState = {
    view: 'home',
    globalQuery: '',
    residentFilters: {
      query: '',
      street: 'all',
      householdType: 'all',
      status: 'all',
      role: 'all',
      sort: 'name-asc',
      viewMode: 'grid'
    },
    serviceFilters: {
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

  function init() {
    mainEl = document.getElementById('main-content');
    globalSearchInput = document.getElementById('global-search-input');
    globalSearchClear = document.getElementById('global-search-clear');
    topbarViewLabel = document.getElementById('topbar-view-label');
    importInput = document.getElementById('import-file-input');

    UI.hydrateIcons(document);
    updateStorageStatus();

    var initialHash = readHashView();
    appState.view = initialHash;

    bindEvents();
    Store.subscribe(function () {
      updateNavBadges();
      render();
    });

    updateNavBadges();
    render();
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
    statusEl.textContent = Store.isStorageAvailable()
      ? 'Offline-ready local storage'
      : 'Session memory mode';
  }

  function updateNavBadges() {
    var stats = Store.getStats();
    setText('nav-count-residents', stats.residentsCount);
    setText('nav-count-streets', stats.streetsCount);
    setText('nav-count-services', stats.servicesCount);
    setText('nav-count-emergency', stats.emergencyCount);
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
    if (activeId && (activeId === 'res-filter-query' || activeId === 'srv-filter-query')) {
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
    } else if (appState.view === 'streets') {
      html = Views.renderStreets();
    } else if (appState.view === 'services') {
      html = Views.renderServices(appState.serviceFilters);
    } else if (appState.view === 'emergency') {
      html = Views.renderEmergency(appState.emergencyFilters);
    } else if (appState.view === 'manage') {
      html = Views.renderManage();
    } else {
      html = Views.renderHome();
    }

    mainEl.innerHTML = html;
    UI.hydrateIcons(mainEl);
    updateActiveNav();
    bindViewInputs();

    if (activeId && (activeId === 'res-filter-query' || activeId === 'srv-filter-query')) {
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

    var srvQuery = document.getElementById('srv-filter-query');
    if (srvQuery) {
      srvQuery.addEventListener('input', function () {
        appState.serviceFilters.query = srvQuery.value;
        render();
      });
    }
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

    // Topbar add button
    document.getElementById('topbar-add-btn').addEventListener('click', function () {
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

    // Delegated click actions across the entire document
    document.addEventListener('click', handleDelegatedClick);
  }

  function clearGlobalSearch() {
    appState.globalQuery = '';
    globalSearchInput.value = '';
    globalSearchClear.hidden = true;
    render();
  }

  function handleDelegatedClick(ev) {
    var trigger = ev.target.closest('[data-action]');
    if (!trigger) return;
    var action = trigger.getAttribute('data-action');
    var id = trigger.getAttribute('data-id');

    switch (action) {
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
      case 'set-resident-view':
        appState.residentFilters.viewMode = trigger.getAttribute('data-mode') || 'grid';
        render();
        break;
      case 'open-item': {
        var type = trigger.getAttribute('data-type');
        if (type === 'resident') Views.openResidentProfile(id);
        else if (type === 'service') {
          var svc = Store.getById('services', id);
          if (svc) Views.openServiceForm(svc);
        } else if (type === 'emergency') {
          var emg = Store.getById('emergency', id);
          if (emg) Views.openEmergencyForm(emg);
        }
        break;
      }
      case 'new-resident':
        Views.openResidentForm(null, trigger.getAttribute('data-street') || '');
        break;
      case 'view-resident':
        Views.openResidentProfile(id);
        break;
      case 'edit-resident':
        Views.openResidentForm(Store.getById('residents', id));
        break;
      case 'delete-resident': {
        var r = Store.getById('residents', id);
        if (r) Views.confirmDeleteResident(r);
        break;
      }
      case 'service-cat':
        appState.serviceFilters.category = trigger.getAttribute('data-category') || 'all';
        render();
        break;
      case 'new-service':
        Views.openServiceForm(null);
        break;
      case 'edit-service':
        Views.openServiceForm(Store.getById('services', id));
        break;
      case 'delete-service': {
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
        Views.openEmergencyForm(null);
        break;
      case 'edit-emergency':
        Views.openEmergencyForm(Store.getById('emergency', id));
        break;
      case 'delete-emergency': {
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
        Views.openStreetForm(null);
        break;
      case 'edit-street':
        Views.openStreetForm(Store.getById('streets', id));
        break;
      case 'delete-street': {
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
        UI.downloadFile('connecta-senjerimalai-residents.csv', Store.exportResidentsCSV(), 'text/csv;charset=utf-8');
        UI.showToast('Exported residents CSV', 'success');
        break;
      case 'export-json':
        UI.downloadFile('connecta-senjerimalai-backup.json', Store.exportJSON(), 'application/json;charset=utf-8');
        UI.showToast('Saved full JSON backup', 'success');
        break;
      case 'import-json':
        importInput.click();
        break;
      case 'reset-data':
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
