/* Connecta – Data Store & Persistence Layer
 * Uses localStorage with schema versioning, defensive error handling,
 * CRUD helpers, search/filter/sort utilities, export/import, and change subscriptions.
 */
(function (global) {
  'use strict';

  global.Connecta = global.Connecta || {};

  var STORAGE_KEY = 'connecta_senjerimalai_v1';
  var listeners = [];
  var storageAvailable = detectStorage();
  var state = loadState();

  function detectStorage() {
    try {
      var probe = '__connecta_probe__';
      global.localStorage.setItem(probe, '1');
      global.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function enforceFixedLocation(communityObj) {
    var fixed = global.Connecta.FIXED_LOCATION;
    var seedCommunity = global.Connecta.SEED_DATA.community;
    return Object.assign({}, clone(seedCommunity), clone(communityObj || {}), {
      locality: fixed.locality,
      city: fixed.city,
      state: fixed.state,
      pincode: fixed.pincode,
      taluk: fixed.taluk,
      locationLabel: fixed.label,
      locationLocked: true
    });
  }

  function migrateBuildingConfigurations(flats, buildings) {
    var seedFlats = global.Connecta.SEED_DATA.flats || [];
    var seedBuildings = global.Connecta.SEED_DATA.buildings || [];
    var buildingMap = {};
    seedBuildings.forEach(function (sb) { buildingMap[sb.id] = sb; });

    seedBuildings.forEach(function (sb) {
      var targetFlats = flats.filter(function (f) { return f.buildingId === sb.id; });
      var allUnassigned = targetFlats.length > 0 && targetFlats.every(function (f) { return f.status === 'Unassigned' && !f.ownerName; });
      var seedForBld = seedFlats.filter(function (sf) { return sf.buildingId === sb.id; });
      var seedConfigured = seedForBld.some(function (sf) { return sf.status !== 'Unassigned'; });
      if (allUnassigned && seedConfigured) {
        var seedById = {};
        seedForBld.forEach(function (sf) { seedById[sf.id] = sf; });
        flats.forEach(function (f) {
          if (seedById[f.id]) {
            f.status = seedById[f.id].status;
          }
        });
        var bObj = buildings.find(function (b) { return b.id === sb.id; });
        if (bObj && buildingMap[sb.id]) {
          bObj.description = buildingMap[sb.id].description;
        }
      }
    });
    return flats;
  }

  function loadState() {
    var seed = clone(global.Connecta.SEED_DATA);
    seed.community = enforceFixedLocation(seed.community);
    if (!storageAvailable) return seed;

    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
        return seed;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return seed;
      var buildings = Array.isArray(parsed.buildings) && parsed.buildings.length ? parsed.buildings : seed.buildings;
      var flats = Array.isArray(parsed.flats) && parsed.flats.length ? parsed.flats : seed.flats;
      migrateBuildingConfigurations(flats, buildings);
      var providers = Array.isArray(parsed.providers) && parsed.providers.length ? parsed.providers : seed.providers;
      var seedPrvMap = {};
      seed.providers.forEach(function (sp) { seedPrvMap[sp.id] = sp; });
      providers.forEach(function (p) {
        var sp = seedPrvMap[p.id];
        if (sp && !p.verified && p.isDemo) {
          if (!p.specialties) p.specialties = sp.specialties;
          if (!p.experienceLabel) p.experienceLabel = sp.experienceLabel;
          if (!p.coverageArea) p.coverageArea = sp.coverageArea;
          if (!p.placeholderContact || p.placeholderContact.indexOf('Inactive placeholder') === 0) {
            p.placeholderContact = sp.placeholderContact;
          }
          if ((!Array.isArray(p.reviews) || !p.reviews.length) && Array.isArray(sp.reviews) && sp.reviews.length) {
            p.reviews = clone(sp.reviews);
          }
        }
      });
      return {
        schemaVersion: parsed.schemaVersion || 1,
        community: enforceFixedLocation(parsed.community),
        buildings: buildings,
        flats: flats,
        rentalBuilding: parsed.rentalBuilding && typeof parsed.rentalBuilding === 'object' ? parsed.rentalBuilding : seed.rentalBuilding,
        rentalHouses: Array.isArray(parsed.rentalHouses) && parsed.rentalHouses.length ? parsed.rentalHouses : seed.rentalHouses,
        serviceCategories: Array.isArray(parsed.serviceCategories) && parsed.serviceCategories.length ? parsed.serviceCategories : seed.serviceCategories,
        providers: providers,
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : seed.announcements,
        streets: Array.isArray(parsed.streets) ? parsed.streets : seed.streets,
        residents: Array.isArray(parsed.residents) ? parsed.residents : seed.residents,
        services: Array.isArray(parsed.services) ? parsed.services : seed.services,
        emergency: Array.isArray(parsed.emergency) ? parsed.emergency : seed.emergency
      };
    } catch (err) {
      return seed;
    }
  }

  var syncingFromServer = false;

  function canSyncApi() {
    return Boolean(global.Connecta.API && global.Connecta.API.isOnline() && global.Connecta.API.getToken());
  }

  function pushToServer() {
    if (syncingFromServer || !canSyncApi()) return;
    global.Connecta.API.put('/api/state', { state: state }).catch(function () { /* keep local copy */ });
  }

  function persist() {
    if (storageAvailable) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        // Storage quota exceeded or blocked; keep working in memory
      }
    }
    pushToServer();
    notify();
  }

  function notify() {
    listeners.forEach(function (fn) {
      try {
        fn(state);
      } catch (err) {
        // Keep other listeners running
      }
    });
  }

  function generateId(prefix) {
    var rand = Math.random().toString(36).slice(2, 7);
    return prefix + '-' + Date.now().toString(36) + '-' + rand;
  }

  function normalizeText(value) {
    return String(value == null ? '' : value).toLowerCase().trim();
  }

  function normalizeDigits(value) {
    return String(value == null ? '' : value).replace(/\D/g, '');
  }

  function doorSortKey(doorNo) {
    var match = String(doorNo || '').match(/(\d+)/);
    var num = match ? parseInt(match[1], 10) : Number.MAX_SAFE_INTEGER;
    return [num, normalizeText(doorNo)];
  }

  function getCollection(key) {
    if (!['residents', 'services', 'emergency', 'streets', 'buildings', 'flats', 'rentalHouses', 'serviceCategories', 'providers', 'issues', 'notifications', 'announcements'].includes(key)) {
      throw new Error('Unknown collection: ' + key);
    }
    return state[key];
  }

  var Store = {
    STORAGE_KEY: STORAGE_KEY,

    isStorageAvailable: function () {
      return storageAvailable;
    },

    syncFromServer: function (isAdminUser) {
      if (!canSyncApi()) return Promise.resolve(false);
      return global.Connecta.API.get('/api/state').then(function (res) {
        if (!res || !res.ok) return false;
        if (!res.state) {
          if (isAdminUser) {
            return global.Connecta.API.put('/api/state', { state: state }).then(function () { return true; });
          }
          return false;
        }
        syncingFromServer = true;
        state = Object.assign({}, clone(global.Connecta.SEED_DATA), res.state, {
          community: enforceFixedLocation(res.state.community)
        });
        if (storageAvailable) {
          try { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
        }
        syncingFromServer = false;
        notify();
        return true;
      }).catch(function () {
        syncingFromServer = false;
        return false;
      });
    },

    subscribe: function (listener) {
      if (typeof listener === 'function') listeners.push(listener);
      return function unsubscribe() {
        listeners = listeners.filter(function (fn) {
          return fn !== listener;
        });
      };
    },

    getFixedLocation: function () {
      return global.Connecta.FIXED_LOCATION;
    },

    getCommunity: function () {
      return enforceFixedLocation(state.community);
    },

    getSnapshot: function () {
      return clone(state);
    },

    getAll: function (collection) {
      return clone(getCollection(collection));
    },

    getById: function (collection, id) {
      var found = getCollection(collection).find(function (item) {
        return item.id === id;
      });
      return found ? clone(found) : null;
    },

    getBuildings: function () {
      return clone(state.buildings || []);
    },

    getFlats: function (buildingId) {
      var all = state.flats || [];
      if (buildingId && buildingId !== 'all') {
        return clone(all.filter(function (f) { return f.buildingId === buildingId; }));
      }
      return clone(all);
    },

    getFlatById: function (id) {
      var found = (state.flats || []).find(function (f) { return f.id === id; });
      return found ? clone(found) : null;
    },

    updateFlat: function (id, patch) {
      var list = state.flats || [];
      var idx = list.findIndex(function (f) { return f.id === id; });
      if (idx === -1) return null;
      var cur = list[idx];
      var updated = Object.assign({}, cur, clone(patch), {
        id: cur.id,
        buildingId: cur.buildingId,
        buildingNumber: cur.buildingNumber,
        buildingName: cur.buildingName,
        buildingCode: cur.buildingCode,
        floor: cur.floor,
        flatNumber: cur.flatNumber,
        unitCode: cur.unitCode,
        updatedAt: new Date().toISOString()
      });
      list[idx] = updated;
      persist();
      return clone(updated);
    },

    getApartmentSummary: function () {
      var buildings = state.buildings || [];
      var flats = state.flats || [];
      var totalSold = flats.filter(function (f) { return f.status === 'Sold'; }).length;
      var totalUnsold = flats.filter(function (f) { return f.status === 'Unsold'; }).length;
      var totalUnassigned = flats.filter(function (f) { return f.status === 'Unassigned'; }).length;
      return {
        buildingCount: buildings.length,
        totalFlats: flats.length,
        totalSold: totalSold,
        totalUnsold: totalUnsold,
        totalUnassigned: totalUnassigned,
        buildings: buildings.map(function (b) {
          var bFlats = flats.filter(function (f) { return f.buildingId === b.id; });
          var soldCount = bFlats.filter(function (f) { return f.status === 'Sold'; }).length;
          var unsoldCount = bFlats.filter(function (f) { return f.status === 'Unsold'; }).length;
          var unassignedCount = bFlats.filter(function (f) { return f.status === 'Unassigned'; }).length;
          var ownersEntered = bFlats.filter(function (f) { return f.status === 'Sold' && f.ownerName; }).length;
          return {
            id: b.id,
            number: b.number,
            code: b.code,
            name: b.name,
            floors: b.floors,
            flatsPerFloor: b.flatsPerFloor,
            totalFlats: bFlats.length,
            soldCount: soldCount,
            unsoldCount: unsoldCount,
            unassignedCount: unassignedCount,
            ownersEntered: ownersEntered,
            description: b.description || ''
          };
        })
      };
    },

    getRentalBuilding: function () {
      return clone(state.rentalBuilding || global.Connecta.SEED_DATA.rentalBuilding);
    },

    getRentalHouses: function () {
      return clone(state.rentalHouses || []);
    },

    getRentalHouseById: function (id) {
      var found = (state.rentalHouses || []).find(function (h) { return h.id === id; });
      return found ? clone(found) : null;
    },

    updateRentalHouse: function (id, patch) {
      var list = state.rentalHouses || [];
      var idx = list.findIndex(function (h) { return h.id === id; });
      if (idx === -1) return null;
      var cur = list[idx];
      var updated = Object.assign({}, cur, clone(patch), {
        id: cur.id,
        buildingId: cur.buildingId,
        buildingName: cur.buildingName,
        houseNumber: cur.houseNumber,
        houseCode: cur.houseCode,
        updatedAt: new Date().toISOString()
      });
      list[idx] = updated;
      persist();
      return clone(updated);
    },

    getRentalSummary: function () {
      var houses = state.rentalHouses || [];
      var occupiedCount = houses.filter(function (h) { return h.status === 'Occupied'; }).length;
      var vacantCount = houses.filter(function (h) { return h.status === 'Vacant'; }).length;
      var familiesEntered = houses.filter(function (h) { return h.status === 'Occupied' && h.familyName; }).length;
      return {
        building: Store.getRentalBuilding(),
        totalHouses: houses.length,
        occupiedCount: occupiedCount,
        vacantCount: vacantCount,
        familiesEntered: familiesEntered
      };
    },

    getCommunityDirectory: function (opts) {
      opts = opts || {};
      var entries = [];
      (state.flats || []).forEach(function (f) {
        if (f.status !== 'Sold') return;
        entries.push({
          id: f.id,
          sourceType: 'flat',
          unitCode: f.unitCode,
          buildingId: f.buildingId,
          buildingNumber: 'Building ' + f.buildingNumber,
          buildingName: f.buildingName,
          unitNumber: 'Flat ' + f.flatNumber,
          floorLabel: 'Floor ' + f.floor,
          residentType: 'Apartment Owner',
          displayName: f.ownerName || '',
          occupancyStatus: f.occupancyStatus || 'Pending',
          familyMembers: Number(f.familyMembers) || 0,
          notes: f.ownerNotes || '',
          updatedAt: f.updatedAt
        });
      });
      (state.rentalHouses || []).forEach(function (h) {
        if (h.status !== 'Occupied') return;
        entries.push({
          id: h.id,
          sourceType: 'rental',
          unitCode: h.houseCode,
          buildingId: h.buildingId,
          buildingNumber: h.buildingName,
          buildingName: h.buildingName,
          unitNumber: 'House ' + h.houseNumber,
          floorLabel: 'Rental Unit',
          residentType: 'Rented Family',
          displayName: h.familyName || '',
          occupancyStatus: 'Occupied',
          familyMembers: Number(h.familyMembers) || 0,
          notes: h.notes || '',
          updatedAt: h.updatedAt
        });
      });

      var q = normalizeText(opts.query);
      var filtered = entries.filter(function (entry) {
        if (opts.building && opts.building !== 'all' && entry.buildingId !== opts.building) return false;
        if (opts.residentType && opts.residentType !== 'all' && entry.residentType !== opts.residentType) return false;
        if (q) {
          var hay = normalizeText([
            entry.unitCode, entry.buildingName, entry.unitNumber,
            entry.residentType, entry.displayName, entry.occupancyStatus, entry.notes
          ].join(' '));
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      filtered.sort(function (a, b) {
        return a.unitCode.localeCompare(b.unitCode);
      });
      return clone(filtered);
    },

    getProviderCategories: function () {
      var cats = state.serviceCategories || [];
      var providers = state.providers || [];
      return cats.map(function (c) {
        var matching = providers.filter(function (p) { return p.categoryId === c.id || p.category === c.name; });
        return Object.assign({}, clone(c), {
          providerCount: matching.length,
          verifiedCount: matching.filter(function (p) { return p.verified && p.phone; }).length
        });
      });
    },

    getProviders: function (opts) {
      opts = opts || {};
      var q = normalizeText(opts.query);
      return clone(
        (state.providers || []).filter(function (p) {
          if (opts.categoryId && opts.categoryId !== 'all' && p.categoryId !== opts.categoryId) return false;
          if (opts.category && opts.category !== 'all' && p.category !== opts.category) return false;
          if (q) {
            var hay = normalizeText([p.name, p.code, p.category, p.availability, p.profileDetails].join(' '));
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        })
      );
    },

    getProviderById: function (id) {
      var found = (state.providers || []).find(function (p) { return p.id === id; });
      return found ? clone(found) : null;
    },

    updateProvider: function (id, patch) {
      var list = state.providers || [];
      var idx = list.findIndex(function (p) { return p.id === id; });
      if (idx === -1) return null;
      var cur = list[idx];
      var merged = Object.assign({}, cur, clone(patch), {
        id: cur.id,
        code: cur.code,
        updatedAt: new Date().toISOString()
      });
      // Never allow verified=true without a real non-placeholder phone number
      var digits = normalizeDigits(merged.phone);
      if (!digits || /^0+$/.test(digits) || digits.indexOf('00000') !== -1) {
        merged.verified = false;
      }
      list[idx] = merged;
      persist();
      return clone(merged);
    },

    addProvider: function (payload) {
      var list = state.providers || [];
      var record = Object.assign({}, clone(payload), {
        id: generateId('prv'),
        code: 'SP-' + ('0' + (list.length + 1)).slice(-2),
        reviews: Array.isArray(payload.reviews) ? payload.reviews : [],
        updatedAt: new Date().toISOString()
      });
      list.push(record);
      persist();
      return clone(record);
    },

    removeProvider: function (id) {
      var list = state.providers || [];
      var idx = list.findIndex(function (p) { return p.id === id; });
      if (idx === -1) return false;
      list.splice(idx, 1);
      persist();
      return true;
    },

    getProviderRatingSummary: function (providerOrId) {
      var p = typeof providerOrId === 'string' ? Store.getProviderById(providerOrId) : providerOrId;
      var reviews = (p && Array.isArray(p.reviews)) ? p.reviews : [];
      if (!reviews.length) {
        return { average: 0, count: 0, demoCount: 0, realCount: 0, isDemoOnly: false };
      }
      var demoCount = reviews.filter(function (r) { return Boolean(r.isDemo); }).length;
      var realCount = reviews.length - demoCount;
      // Once real resident reviews exist, average real reviews; otherwise show labeled demo average
      var pool = realCount > 0 ? reviews.filter(function (r) { return !r.isDemo; }) : reviews;
      var sum = pool.reduce(function (acc, r) { return acc + (Number(r.rating) || 0); }, 0);
      var avg = Math.round((sum / pool.length) * 10) / 10;
      return {
        average: avg,
        count: pool.length,
        totalReviews: reviews.length,
        demoCount: demoCount,
        realCount: realCount,
        isDemoOnly: realCount === 0 && demoCount > 0
      };
    },

    addProviderReview: function (providerId, payload) {
      var list = state.providers || [];
      var p = list.find(function (item) { return item.id === providerId; });
      if (!p) return { ok: false, error: 'Provider not found.' };
      var rating = parseInt(payload.rating, 10);
      if (isNaN(rating) || rating < 1 || rating > 5) {
        return { ok: false, error: 'Select a rating between 1 and 5 stars.' };
      }
      var authorName = String(payload.authorName || '').trim() || 'Community Resident';
      var comment = String(payload.comment || '').trim();
      if (!Array.isArray(p.reviews)) p.reviews = [];
      var review = {
        id: generateId('rev'),
        authorName: authorName,
        authorId: payload.authorId || '',
        rating: rating,
        comment: comment,
        isDemo: false,
        createdAt: new Date().toISOString()
      };
      p.reviews.unshift(review);
      p.updatedAt = new Date().toISOString();
      persist();
      return { ok: true, review: clone(review) };
    },

    removeProviderReview: function (providerId, reviewId) {
      var list = state.providers || [];
      var p = list.find(function (item) { return item.id === providerId; });
      if (!p || !Array.isArray(p.reviews)) return false;
      var before = p.reviews.length;
      p.reviews = p.reviews.filter(function (r) { return r.id !== reviewId; });
      if (p.reviews.length === before) return false;
      persist();
      return true;
    },

    getIssues: function (opts) {
      opts = opts || {};
      var q = normalizeText(opts.query);
      return clone(
        (state.issues || []).filter(function (item) {
          if (opts.status && opts.status !== 'all' && item.status !== opts.status) return false;
          if (opts.category && opts.category !== 'all' && item.category !== opts.category) return false;
          if (opts.reportedById && item.reportedById !== opts.reportedById) return false;
          if (q) {
            var hay = normalizeText([item.complaintId, item.title, item.category, item.description, item.locationRef, item.status, item.reportedByName].join(' '));
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        })
      );
    },

    getIssueById: function (idOrCode) {
      var norm = normalizeText(idOrCode);
      var found = (state.issues || []).find(function (item) {
        return item.id === idOrCode || normalizeText(item.complaintId) === norm;
      });
      return found ? clone(found) : null;
    },

    addIssue: function (payload) {
      if (!Array.isArray(state.issues)) state.issues = [];
      var year = new Date().getFullYear();
      var seq = state.issues.length + 1;
      var complaintId;
      do {
        complaintId = 'CMP-' + year + '-' + ('000' + seq).slice(-4);
        seq += 1;
      } while (state.issues.some(function (x) { return x.complaintId === complaintId; }));

      var now = new Date().toISOString();
      var photoDataUrl = typeof payload.photoDataUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(payload.photoDataUrl)
        ? payload.photoDataUrl
        : '';

      var record = {
        id: generateId('iss'),
        complaintId: complaintId,
        category: String(payload.category || 'Other'),
        title: String(payload.title || '').trim(),
        description: String(payload.description || '').trim(),
        locationRef: String(payload.locationRef || '').trim(),
        priority: String(payload.priority || 'Medium'),
        photoDataUrl: photoDataUrl,
        photoName: String(payload.photoName || ''),
        status: 'Submitted',
        assignedProviderId: '',
        assignedProviderName: '',
        reportedById: String(payload.reportedById || ''),
        reportedByName: String(payload.reportedByName || 'Community Resident'),
        history: [{ status: 'Submitted', note: 'Issue reported by resident', by: String(payload.reportedByName || 'Resident'), at: now }],
        createdAt: now,
        updatedAt: now
      };
      state.issues.unshift(record);
      if (!Array.isArray(state.notifications)) state.notifications = [];
      state.notifications.unshift({
        id: generateId('ntf'),
        targetRole: 'coordinator',
        targetUserId: '',
        type: 'new-issue',
        complaintId: record.complaintId,
        issueId: record.id,
        title: 'New Issue: ' + record.complaintId,
        message: record.category + ' (' + record.priority + ') — ' + record.title + (record.locationRef ? ' at ' + record.locationRef : ''),
        readBy: [],
        createdAt: now
      });
      persist();
      return clone(record);
    },

    updateIssue: function (id, patch, actorName) {
      var list = state.issues || [];
      var idx = list.findIndex(function (item) { return item.id === id; });
      if (idx === -1) return null;
      var cur = list[idx];
      var allowedStatuses = ['Submitted', 'Under Review', 'Provider Assigned', 'In Progress', 'Resolved'];
      var nextStatus = patch.status && allowedStatuses.indexOf(patch.status) !== -1 ? patch.status : cur.status;
      var providerId = patch.assignedProviderId != null ? String(patch.assignedProviderId) : cur.assignedProviderId;
      var providerName = cur.assignedProviderName;
      if (patch.assignedProviderId !== undefined) {
        if (!providerId) {
          providerName = '';
        } else {
          var prv = (state.providers || []).find(function (p) { return p.id === providerId; });
          providerName = prv ? prv.name + ' (' + prv.code + ')' : String(patch.assignedProviderName || '');
          if (nextStatus === 'Submitted' || nextStatus === 'Under Review') {
            nextStatus = 'Provider Assigned';
          }
        }
      }

      var now = new Date().toISOString();
      var note = String(patch.note || '').trim();
      var statusChanged = nextStatus !== cur.status;
      var providerChanged = providerId !== cur.assignedProviderId;

      if (!Array.isArray(cur.history)) cur.history = [];
      var histNote = note || (providerChanged && providerName ? 'Assigned to ' + providerName : 'Status updated to ' + nextStatus);
      if (statusChanged || providerChanged || note) {
        cur.history.push({
          status: nextStatus,
          note: histNote,
          by: String(actorName || 'Coordinator'),
          at: now
        });
      }

      cur.status = nextStatus;
      cur.assignedProviderId = providerId;
      cur.assignedProviderName = providerName;
      cur.updatedAt = now;

      if (statusChanged || providerChanged) {
        if (!Array.isArray(state.notifications)) state.notifications = [];
        state.notifications.unshift({
          id: generateId('ntf'),
          targetRole: '',
          targetUserId: cur.reportedById || '',
          type: 'status-update',
          complaintId: cur.complaintId,
          issueId: cur.id,
          title: 'Update on ' + cur.complaintId + ': ' + nextStatus,
          message: histNote,
          readBy: [],
          createdAt: now
        });
      }

      persist();
      return clone(cur);
    },

    getAnnouncements: function (opts) {
      opts = opts || {};
      var list = (state.announcements || []).filter(function (a) {
        if (opts.category && opts.category !== 'all' && a.category !== opts.category) return false;
        return true;
      });
      return clone(list).sort(function (a, b) {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
      });
    },

    getAnnouncementById: function (id) {
      var found = (state.announcements || []).find(function (a) { return a.id === id; });
      return found ? clone(found) : null;
    },

    addAnnouncement: function (payload, actorName) {
      if (!Array.isArray(state.announcements)) state.announcements = [];
      var now = new Date().toISOString();
      var rec = {
        id: generateId('ann'),
        title: String(payload.title || '').trim(),
        category: String(payload.category || 'Other'),
        priority: String(payload.priority || 'Normal'),
        pinned: Boolean(payload.pinned),
        isDemo: false,
        effectiveDate: String(payload.effectiveDate || ''),
        body: String(payload.body || '').trim(),
        publishedBy: String(actorName || 'Administrator'),
        createdAt: now,
        updatedAt: now
      };
      state.announcements.unshift(rec);
      if (!Array.isArray(state.notifications)) state.notifications = [];
      state.notifications.unshift({
        id: generateId('ntf'),
        targetRole: 'all',
        targetUserId: '',
        type: 'announcement',
        complaintId: '',
        title: 'Notice: ' + rec.title,
        message: rec.category + (rec.effectiveDate ? ' (' + rec.effectiveDate + ')' : '') + ' — ' + rec.body.slice(0, 120),
        readBy: [],
        createdAt: now
      });
      persist();
      return clone(rec);
    },

    updateAnnouncement: function (id, patch) {
      var list = state.announcements || [];
      var idx = list.findIndex(function (a) { return a.id === id; });
      if (idx === -1) return null;
      list[idx] = Object.assign({}, list[idx], clone(patch), {
        id: list[idx].id,
        updatedAt: new Date().toISOString()
      });
      persist();
      return clone(list[idx]);
    },

    removeAnnouncement: function (id) {
      var list = state.announcements || [];
      var idx = list.findIndex(function (a) { return a.id === id; });
      if (idx === -1) return false;
      list.splice(idx, 1);
      persist();
      return true;
    },

    getNotificationsForUser: function (user) {
      if (!user) return [];
      var isCoord = user.role === 'coordinator' || user.role === 'admin';
      return clone(
        (state.notifications || []).filter(function (n) {
          if (n.targetRole === 'all') return true;
          if (n.targetUserId && n.targetUserId === user.id) return true;
          if (n.targetRole === 'coordinator' && isCoord) return true;
          return false;
        }).map(function (n) {
          var readBy = Array.isArray(n.readBy) ? n.readBy : [];
          return Object.assign({}, n, { isRead: readBy.indexOf(user.id) !== -1 });
        })
      );
    },

    getUnreadNotificationCount: function (user) {
      return Store.getNotificationsForUser(user).filter(function (n) { return !n.isRead; }).length;
    },

    markNotificationRead: function (notificationId, userId) {
      if (!userId) return;
      var n = (state.notifications || []).find(function (item) { return item.id === notificationId; });
      if (!n) return;
      if (!Array.isArray(n.readBy)) n.readBy = [];
      if (n.readBy.indexOf(userId) === -1) {
        n.readBy.push(userId);
        persist();
      }
    },

    markAllNotificationsRead: function (user) {
      if (!user) return;
      var changed = false;
      var isCoord = user.role === 'coordinator' || user.role === 'admin';
      (state.notifications || []).forEach(function (n) {
        var relevant = n.targetRole === 'all' || (n.targetUserId && n.targetUserId === user.id) || (n.targetRole === 'coordinator' && isCoord);
        if (!relevant) return;
        if (!Array.isArray(n.readBy)) n.readBy = [];
        if (n.readBy.indexOf(user.id) === -1) {
          n.readBy.push(user.id);
          changed = true;
        }
      });
      if (changed) persist();
    },

    getStats: function () {
      var committeeRoles = ['President', 'Secretary', 'Treasurer', 'Ward Representative', 'Street Coordinator'];
      var committeeCount = state.residents.filter(function (r) {
        return committeeRoles.indexOf(r.role) !== -1;
      }).length;
      var activeHouseholds = state.residents.filter(function (r) {
        return r.status === 'Active';
      }).length;
      var totalMembers = state.residents.reduce(function (sum, r) {
        return sum + (Number(r.familyCount) || 0);
      }, 0);
      var ownersCount = state.residents.filter(function (r) {
        return r.householdType === 'Owner' || r.householdType === 'Senior Citizen';
      }).length;

      return {
        residentsCount: state.residents.length,
        activeHouseholds: activeHouseholds,
        totalMembers: totalMembers,
        ownersCount: ownersCount,
        committeeCount: committeeCount,
        buildingsCount: (state.buildings || []).length,
        flatsCount: (state.flats || []).length,
        rentalHousesCount: (state.rentalHouses || []).length,
        rentalOccupiedCount: (state.rentalHouses || []).filter(function (h) { return h.status === 'Occupied'; }).length,
        directoryCount:
          (state.flats || []).filter(function (f) { return f.status === 'Sold'; }).length +
          (state.rentalHouses || []).filter(function (h) { return h.status === 'Occupied'; }).length,
        serviceCategoriesCount: (state.serviceCategories || []).length,
        providersCount: (state.providers || []).length,
        verifiedProvidersCount: (state.providers || []).filter(function (p) { return p.verified && p.phone; }).length,
        issuesCount: (state.issues || []).length,
        openIssuesCount: (state.issues || []).filter(function (i) { return i.status !== 'Resolved'; }).length,
        announcementsCount: (state.announcements || []).length,
        streetsCount: state.streets.length,
        servicesCount: state.services.length,
        emergencyCount: state.emergency.length
      };
    },

    getStreetSummaries: function () {
      var map = {};
      state.streets.forEach(function (street) {
        map[street.name] = {
          id: street.id,
          name: street.name,
          code: street.code || street.name.slice(0, 2).toUpperCase(),
          zone: street.zone || 'Community',
          description: street.description || '',
          households: 0,
          owners: 0,
          tenants: 0,
          members: 0,
          coordinator: ''
        };
      });

      state.residents.forEach(function (r) {
        if (!map[r.street]) {
          map[r.street] = {
            id: 'auto-' + normalizeText(r.street).replace(/\s+/g, '-'),
            name: r.street || 'Unassigned',
            code: (r.street || 'UN').slice(0, 2).toUpperCase(),
            zone: 'Unlisted',
            description: 'Street referenced by existing directory records.',
            households: 0,
            owners: 0,
            tenants: 0,
            members: 0,
            coordinator: ''
          };
        }
        var bucket = map[r.street];
        bucket.households += 1;
        bucket.members += Number(r.familyCount) || 0;
        if (r.householdType === 'Tenant') {
          bucket.tenants += 1;
        } else {
          bucket.owners += 1;
        }
        if (r.role === 'Street Coordinator' && !bucket.coordinator) {
          bucket.coordinator = r.name;
        }
      });

      return Object.keys(map)
        .map(function (key) {
          return map[key];
        })
        .sort(function (a, b) {
          return b.households - a.households || a.name.localeCompare(b.name);
        });
    },

    getStreetNames: function () {
      var set = {};
      state.streets.forEach(function (s) {
        if (s.name) set[s.name] = true;
      });
      state.residents.forEach(function (r) {
        if (r.street) set[r.street] = true;
      });
      return Object.keys(set).sort(function (a, b) {
        return a.localeCompare(b);
      });
    },

    getServiceCategories: function () {
      var defaults = [
        'Electrician',
        'Plumber',
        'Medical & Pharmacy',
        'Grocery',
        'Water Supplier',
        'Transport',
        'Milk & Dairy',
        'Education',
        'Carpenter',
        'Other'
      ];
      var set = {};
      defaults.forEach(function (c) { set[c] = true; });
      state.services.forEach(function (s) {
        if (s.category) set[s.category] = true;
      });
      return Object.keys(set).sort(function (a, b) {
        return a.localeCompare(b);
      });
    },

    getEmergencyCategories: function () {
      var defaults = ['Emergency', 'Medical', 'Police', 'Fire', 'Helpline', 'Utility', 'Civic'];
      var set = {};
      defaults.forEach(function (c) { set[c] = true; });
      state.emergency.forEach(function (e) {
        if (e.category) set[e.category] = true;
      });
      return Object.keys(set);
    },

    findDuplicateResident: function (doorNo, street, excludeId) {
      var targetDoor = normalizeText(doorNo);
      var targetStreet = normalizeText(street);
      if (!targetDoor || !targetStreet) return null;
      return state.residents.find(function (r) {
        return (
          r.id !== excludeId &&
          normalizeText(r.doorNo) === targetDoor &&
          normalizeText(r.street) === targetStreet
        );
      }) || null;
    },

    add: function (collection, payload) {
      var list = getCollection(collection);
      var prefixMap = {
        residents: 'res',
        services: 'srv',
        emergency: 'emg',
        streets: 'str'
      };
      var record = Object.assign({}, clone(payload), {
        id: generateId(prefixMap[collection]),
        updatedAt: new Date().toISOString()
      });
      list.unshift(record);
      persist();
      return clone(record);
    },

    update: function (collection, id, patch) {
      var list = getCollection(collection);
      var index = list.findIndex(function (item) {
        return item.id === id;
      });
      if (index === -1) return null;

      var previous = list[index];
      var updated = Object.assign({}, previous, clone(patch), {
        id: previous.id,
        updatedAt: new Date().toISOString()
      });
      list[index] = updated;

      // Cascade street name updates across residents & services
      if (collection === 'streets' && patch.name && previous.name !== patch.name) {
        state.residents.forEach(function (r) {
          if (r.street === previous.name) r.street = patch.name;
        });
        state.services.forEach(function (s) {
          if (s.street === previous.name) s.street = patch.name;
        });
      }

      persist();
      return clone(updated);
    },

    remove: function (collection, id) {
      var list = getCollection(collection);
      var index = list.findIndex(function (item) {
        return item.id === id;
      });
      if (index === -1) return false;
      list.splice(index, 1);
      persist();
      return true;
    },

    filterResidents: function (opts) {
      opts = opts || {};
      var q = normalizeText(opts.query);
      var qDigits = normalizeDigits(opts.query);
      var results = state.residents.filter(function (r) {
        if (opts.street && opts.street !== 'all' && r.street !== opts.street) return false;
        if (opts.householdType && opts.householdType !== 'all' && r.householdType !== opts.householdType) return false;
        if (opts.status && opts.status !== 'all' && r.status !== opts.status) return false;
        if (opts.role && opts.role !== 'all') {
          if (opts.role === '__committee__') {
            var committee = ['President', 'Secretary', 'Treasurer', 'Ward Representative', 'Street Coordinator'];
            if (committee.indexOf(r.role) === -1) return false;
          } else if (r.role !== opts.role) {
            return false;
          }
        }
        if (q) {
          var haystack = normalizeText([
            r.name, r.doorNo, r.street, r.householdType, r.status,
            r.role, r.email, r.occupation, r.bloodGroup, r.vehicleNo, r.notes
          ].join(' '));
          var phoneMatch = opts.allowPhoneSearch && qDigits && (
            normalizeDigits(r.phone).indexOf(qDigits) !== -1 ||
            normalizeDigits(r.altPhone).indexOf(qDigits) !== -1
          );
          if (haystack.indexOf(q) === -1 && !phoneMatch) return false;
        }
        return true;
      });

      var sortBy = opts.sort || 'name-asc';
      results.sort(function (a, b) {
        if (sortBy === 'name-desc') return String(b.name).localeCompare(String(a.name));
        if (sortBy === 'street') {
          return String(a.street).localeCompare(String(b.street)) || compareDoor(a.doorNo, b.doorNo);
        }
        if (sortBy === 'door') return compareDoor(a.doorNo, b.doorNo);
        if (sortBy === 'recent') {
          return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
        }
        return String(a.name).localeCompare(String(b.name));
      });

      return clone(results);
    },

    filterServices: function (opts) {
      opts = opts || {};
      var q = normalizeText(opts.query);
      var qDigits = normalizeDigits(opts.query);
      return clone(
        state.services
          .filter(function (s) {
            if (opts.category && opts.category !== 'all' && s.category !== opts.category) return false;
            if (q) {
              var hay = normalizeText([
                s.name, s.contactPerson, s.category, s.street, s.availability, s.hours, s.notes
              ].join(' '));
              var phoneMatch = qDigits && normalizeDigits(s.phone).indexOf(qDigits) !== -1;
              if (hay.indexOf(q) === -1 && !phoneMatch) return false;
            }
            return true;
          })
          .sort(function (a, b) {
            return String(a.name).localeCompare(String(b.name));
          })
      );
    },

    filterEmergency: function (opts) {
      opts = opts || {};
      var q = normalizeText(opts.query);
      var qDigits = normalizeDigits(opts.query);
      var priorityRank = { Critical: 0, High: 1, Normal: 2 };
      return clone(
        state.emergency
          .filter(function (e) {
            if (opts.category && opts.category !== 'all' && e.category !== opts.category) return false;
            if (q) {
              var hay = normalizeText([
                e.name, e.category, e.number, e.address, e.availability, e.notes
              ].join(' '));
              var numMatch = qDigits && normalizeDigits(e.number).indexOf(qDigits) !== -1;
              if (hay.indexOf(q) === -1 && !numMatch) return false;
            }
            return true;
          })
          .sort(function (a, b) {
            var pa = priorityRank[a.priority] != null ? priorityRank[a.priority] : 3;
            var pb = priorityRank[b.priority] != null ? priorityRank[b.priority] : 3;
            return pa - pb || String(a.name).localeCompare(String(b.name));
          })
      );
    },

    globalSearch: function (query, opts) {
      opts = opts || {};
      return {
        directory: Store.getCommunityDirectory({ query: query }),
        residents: Store.filterResidents({ query: query, sort: 'name-asc', allowPhoneSearch: Boolean(opts.allowPhoneSearch) }),
        services: Store.filterServices({ query: query }),
        emergency: Store.filterEmergency({ query: query })
      };
    },

    getRecentActivity: function (limit) {
      limit = limit || 6;
      var combined = [];
      state.residents.forEach(function (r) {
        combined.push({
          type: 'resident',
          id: r.id,
          title: r.name,
          subtitle: 'Door ' + r.doorNo + ', ' + r.street,
          updatedAt: r.updatedAt
        });
      });
      state.services.forEach(function (s) {
        combined.push({
          type: 'service',
          id: s.id,
          title: s.name,
          subtitle: s.category + ' · ' + s.street,
          updatedAt: s.updatedAt
        });
      });
      state.emergency.forEach(function (e) {
        combined.push({
          type: 'emergency',
          id: e.id,
          title: e.name,
          subtitle: e.category + ' · ' + e.number,
          updatedAt: e.updatedAt
        });
      });
      combined.sort(function (a, b) {
        return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
      });
      return combined.slice(0, limit);
    },

    exportJSON: function () {
      return JSON.stringify(
        Object.assign({}, state, { exportedAt: new Date().toISOString() }),
        null,
        2
      );
    },

    exportResidentsCSV: function () {
      var headers = [
        'Name', 'Door No', 'Street', 'Household Type', 'Status', 'Role',
        'Phone', 'Alternate Phone', 'Email', 'Family Count',
        'Vehicle No', 'Blood Group', 'Occupation', 'Notes', 'Updated At'
      ];
      function csvCell(val) {
        var str = String(val == null ? '' : val);
        if (/[",\r\n]/.test(str)) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      }
      var rows = [headers.map(csvCell).join(',')];
      state.residents.forEach(function (r) {
        rows.push([
          r.name, r.doorNo, r.street, r.householdType, r.status, r.role,
          r.phone, r.altPhone, r.email, r.familyCount,
          r.vehicleNo, r.bloodGroup, r.occupation, r.notes, r.updatedAt
        ].map(csvCell).join(','));
      });
      return rows.join('\r\n');
    },

    importJSON: function (rawText) {
      var parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch (err) {
        return { ok: false, error: 'Invalid JSON file format.' };
      }
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Backup file does not contain a valid object.' };
      }
      var hasAny =
        Array.isArray(parsed.residents) ||
        Array.isArray(parsed.services) ||
        Array.isArray(parsed.emergency) ||
        Array.isArray(parsed.streets);
      if (!hasAny) {
        return { ok: false, error: 'Backup JSON is missing Connecta directory lists.' };
      }

      state = {
        schemaVersion: 1,
        community: enforceFixedLocation(parsed.community),
        buildings: Array.isArray(parsed.buildings) && parsed.buildings.length ? parsed.buildings : state.buildings,
        flats: Array.isArray(parsed.flats) && parsed.flats.length ? parsed.flats : state.flats,
        rentalBuilding: parsed.rentalBuilding && typeof parsed.rentalBuilding === 'object' ? parsed.rentalBuilding : state.rentalBuilding,
        rentalHouses: Array.isArray(parsed.rentalHouses) && parsed.rentalHouses.length ? parsed.rentalHouses : state.rentalHouses,
        serviceCategories: Array.isArray(parsed.serviceCategories) && parsed.serviceCategories.length ? parsed.serviceCategories : state.serviceCategories,
        providers: Array.isArray(parsed.providers) && parsed.providers.length ? parsed.providers : state.providers,
        issues: Array.isArray(parsed.issues) ? parsed.issues : state.issues,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : state.notifications,
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : state.announcements,
        streets: Array.isArray(parsed.streets) ? sanitizeList(parsed.streets, 'str') : state.streets,
        residents: Array.isArray(parsed.residents) ? sanitizeList(parsed.residents, 'res') : state.residents,
        services: Array.isArray(parsed.services) ? sanitizeList(parsed.services, 'srv') : state.services,
        emergency: Array.isArray(parsed.emergency) ? sanitizeList(parsed.emergency, 'emg') : state.emergency
      };
      persist();
      return {
        ok: true,
        counts: Store.getStats()
      };
    },

    resetToSeed: function () {
      state = clone(global.Connecta.SEED_DATA);
      persist();
      return clone(state);
    }
  };

  function compareDoor(a, b) {
    var ka = doorSortKey(a);
    var kb = doorSortKey(b);
    return ka[0] - kb[0] || ka[1].localeCompare(kb[1]);
  }

  function sanitizeList(list, prefix) {
    return list
      .filter(function (item) {
        return item && typeof item === 'object' && typeof item.name === 'string' && item.name.trim();
      })
      .map(function (item) {
        return Object.assign({}, item, {
          id: item.id || generateId(prefix),
          updatedAt: item.updatedAt || new Date().toISOString()
        });
      });
  }

  global.Connecta.Store = Store;
})(window);
