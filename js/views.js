/* Connecta – View Renderers & Form Modals */
(function (global) {
  'use strict';

  global.Connecta = global.Connecta || {};

  var Store = global.Connecta.Store;
  var Auth = global.Connecta.Auth;
  var UI = global.Connecta.UI;
  var esc = UI.escapeHtml;

  function canAdmin() {
    return Boolean(Auth && Auth.isAdmin());
  }

  var COMMITTEE_ROLES = [
    'President',
    'Secretary',
    'Treasurer',
    'Ward Representative',
    'Street Coordinator'
  ];
  var ALL_ROLES = ['Resident'].concat(COMMITTEE_ROLES, ['Volunteer']);
  var HOUSEHOLD_TYPES = ['Owner', 'Tenant', 'Family', 'Senior Citizen'];
  var STATUS_OPTIONS = ['Active', 'Away', 'Vacant'];
  var BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  var AVAILABILITY_OPTIONS = ['24×7', 'Daily', 'On Call', 'Weekdays', 'Weekends'];
  var PRIORITY_OPTIONS = ['Critical', 'High', 'Normal'];

  function statusBadgeClass(status) {
    if (status === 'Active') return 'badge-success';
    if (status === 'Away') return 'badge-warning';
    return 'badge-neutral';
  }

  function priorityBadgeClass(priority) {
    if (priority === 'Critical') return 'badge-danger';
    if (priority === 'High') return 'badge-accent';
    return 'badge-info';
  }

  function isCommittee(role) {
    return COMMITTEE_ROLES.indexOf(role) !== -1;
  }

  /* ======================== OVERVIEW ======================== */
  function renderHome() {
    var community = Store.getCommunity();
    var stats = Store.getStats();
    var streets = Store.getStreetSummaries();
    var recent = Store.getRecentActivity(6);
    var maxHouseholds = Math.max.apply(
      null,
      [1].concat(streets.map(function (s) { return s.households; }))
    );

    var streetRowsHtml = streets.slice(0, 6).map(function (s) {
      var pct = Math.max(6, Math.round((s.households / maxHouseholds) * 100));
      return (
        '<button type="button" class="street-row" data-action="filter-street" data-street="' + esc(s.name) + '">' +
        '<div class="street-row-head">' +
        '<span class="street-row-name">' + esc(s.name) + '</span>' +
        '<span class="street-row-count">' + s.households + (s.households === 1 ? ' home' : ' homes') + '</span>' +
        '</div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;"></div></div>' +
        '</button>'
      );
    }).join('');

    var recentHtml = recent.length
      ? recent.map(function (item) {
          var tone = item.type === 'emergency' ? 'red' : UI.avatarColor(item.title);
          var tag = item.type === 'resident' ? 'Resident' : item.type === 'service' ? 'Service' : 'Civic';
          return (
            '<button type="button" class="recent-item" data-action="open-item" data-type="' + esc(item.type) + '" data-id="' + esc(item.id) + '">' +
            '<div class="avatar avatar-sm avatar-' + esc(tone) + '">' + esc(UI.initials(item.title)) + '</div>' +
            '<div class="recent-meta-wrap">' +
            '<div class="recent-name">' + esc(item.title) + '</div>' +
            '<div class="recent-sub">' + esc(tag + ' · ' + item.subtitle) + '</div>' +
            '</div>' +
            '<span class="recent-time">' + esc(UI.formatRelativeTime(item.updatedAt)) + '</span>' +
            '</button>'
          );
        }).join('')
      : '<p style="color:var(--text-muted);font-size:var(--text-sm);margin:0;">No records yet. Add your first resident to get started.</p>';

    return (
      '<section class="hero-banner">' +
      '<div>' +
      '<div class="hero-eyebrow">' + UI.icon('lock') + ' ' + esc(community.locationLabel) + ' · ' + esc(community.pincode) + ' (Fixed Location)</div>' +
      '<h1 class="hero-title">' + esc(community.name) + '</h1>' +
      '<p class="hero-desc">Maintain, organize, update, and quickly retrieve household records, local neighborhood services, and essential civic contacts for Senjerimalai residents.</p>' +
      '<div class="hero-actions">' +
      '<button type="button" class="btn btn-accent" data-action="nav" data-view="apartments">' + UI.icon('building') + ' Apartments (30 Flats)</button>' +
      '<button type="button" class="btn btn-secondary" data-action="nav" data-view="rentals">' + UI.icon('key') + ' Rental Building (6)</button>' +
      '<button type="button" class="btn btn-secondary" data-action="nav" data-view="residents">' + UI.icon('users') + ' Browse Directory</button>' +
      '<button type="button" class="btn btn-secondary" data-action="nav" data-view="emergency">' + UI.icon('shield') + ' Emergency Numbers</button>' +
      '<button type="button" class="btn btn-secondary" data-action="nav" data-view="how-it-works">' + UI.icon('help') + ' How It Works</button>' +
      '</div>' +
      '</div>' +
      '</section>' +

      '<section class="kpi-grid" aria-label="Community directory summary">' +
      '<button type="button" class="kpi-card" data-action="nav" data-view="residents">' +
      '<div class="kpi-top"><span class="kpi-label">Registered Households</span><span class="kpi-icon teal">' + UI.icon('users') + '</span></div>' +
      '<div class="kpi-value">' + stats.residentsCount + '</div>' +
      '<div class="kpi-meta">' + stats.totalMembers + ' members · ' + stats.activeHouseholds + ' active</div>' +
      '</button>' +
      '<button type="button" class="kpi-card" data-action="filter-committee">' +
      '<div class="kpi-top"><span class="kpi-label">Committee &amp; Leads</span><span class="kpi-icon terra">' + UI.icon('award') + '</span></div>' +
      '<div class="kpi-value">' + stats.committeeCount + '</div>' +
      '<div class="kpi-meta">Across ' + stats.streetsCount + ' streets &amp; blocks</div>' +
      '</button>' +
      '<button type="button" class="kpi-card" data-action="nav" data-view="services">' +
      '<div class="kpi-top"><span class="kpi-label">Local Services</span><span class="kpi-icon blue">' + UI.icon('wrench') + '</span></div>' +
      '<div class="kpi-value">' + stats.servicesCount + '</div>' +
      '<div class="kpi-meta">Trusted neighborhood contacts</div>' +
      '</button>' +
      '<button type="button" class="kpi-card" data-action="nav" data-view="emergency">' +
      '<div class="kpi-top"><span class="kpi-label">Emergency &amp; Civic</span><span class="kpi-icon red">' + UI.icon('shield') + '</span></div>' +
      '<div class="kpi-value">' + stats.emergencyCount + '</div>' +
      '<div class="kpi-meta">24×7 helplines &amp; local offices</div>' +
      '</button>' +
      '</section>' +

      '<div class="dashboard-grid">' +
      '<div class="stack">' +
      '<section class="panel">' +
      '<div class="panel-header">' +
      '<h2 class="panel-title">Streets &amp; Blocks Coverage</h2>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="streets">Manage Streets</button>' +
      '</div>' +
      '<div class="panel-body"><div class="street-row-list">' + streetRowsHtml + '</div></div>' +
      '</section>' +

      '<section class="panel">' +
      '<div class="panel-header">' +
      '<h2 class="panel-title">Senjerimalai Community Profile</h2>' +
      '</div>' +
      '<div class="panel-body">' +
      '<dl class="info-kv-list">' +
      '<div class="info-kv-row"><dt>Fixed Location</dt><dd>' + esc(community.locationLabel) + ' <span class="badge badge-primary">Locked</span></dd></div>' +
      '<div class="info-kv-row"><dt>Taluk / District</dt><dd>' + esc(community.taluk + ', ' + community.city) + '</dd></div>' +
      '<div class="info-kv-row"><dt>State &amp; PIN</dt><dd>' + esc(community.state + ' · ' + community.pincode) + '</dd></div>' +
      '<div class="info-kv-row"><dt>Landmark</dt><dd>' + esc(community.landmark) + '</dd></div>' +
      '<div class="info-kv-row"><dt>Meeting Schedule</dt><dd>' + esc(community.meetingNote) + '</dd></div>' +
      '<div class="info-kv-row"><dt>Water Supply</dt><dd>' + esc(community.waterSupplyNote) + '</dd></div>' +
      '</dl>' +
      '</div>' +
      '</section>' +
      '</div>' +

      '<section class="panel">' +
      '<div class="panel-header">' +
      '<h2 class="panel-title">Latest Announcements</h2>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="announcements">View All</button>' +
      '</div>' +
      '<div class="panel-body">' +
      (Store.getAnnouncements({}).slice(0, 2).map(function (a) {
        return '<div class="review-item" style="margin-bottom:8px;"><div class="review-head"><span class="review-author">' + esc(a.title) + '</span><span class="badge badge-info">' + esc(a.category) + '</span></div><p class="review-comment">' + esc(a.body) + '</p></div>';
      }).join('') || '<p style="margin:0;font-size:var(--text-xs);color:var(--text-muted);">No announcements yet.</p>') +
      '</div>' +
      '</section>' +

      '<section class="panel">' +
      '<div class="panel-header">' +
      '<h2 class="panel-title">Recently Updated</h2>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="residents">View All</button>' +
      '</div>' +
      '<div class="panel-body"><div class="recent-list">' + recentHtml + '</div></div>' +
      '</section>' +
      '</div>'
    );
  }

  /* ======================== RESIDENTS DIRECTORY ======================== */
  /* ======================== COMMUNITY DIRECTORY (Prompt 10) ======================== */
  function renderDirectoryEntryCard(entry) {
    var isOwner = entry.residentType === 'Apartment Owner';
    var nameDisplay = entry.displayName || 'Pending admin entry';
    var actionType = entry.sourceType === 'flat' ? 'view-flat' : 'view-rental';
    var editType = entry.sourceType === 'flat' ? 'edit-flat' : 'edit-rental';
    return (
      '<article class="entity-card">' +
      '<div class="entity-head">' +
      '<div class="avatar ' + (isOwner ? 'avatar-navy' : 'avatar-sky') + '">' + esc(entry.unitCode.slice(0, 2)) + '</div>' +
      '<div class="entity-title-block">' +
      '<h3 class="entity-name">' + esc(nameDisplay) + '</h3>' +
      '<div class="entity-sub">' + esc(entry.buildingName + ' · ' + entry.unitNumber + ' (' + entry.unitCode + ')') + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge ' + (isOwner ? 'badge-primary' : 'badge-info') + '">' + esc(entry.residentType) + '</span>' +
      '<span class="badge badge-neutral">' + esc(entry.floorLabel) + '</span>' +
      (entry.displayName ? '<span class="badge badge-success">Recorded</span>' : '<span class="badge badge-warning">Pending Entry</span>') +
      '</div>' +
      '<div class="entity-details">' +
      '<div class="detail-line">' + UI.icon('building') + '<span>' + esc(entry.buildingName + ' · ' + entry.unitNumber) + '</span></div>' +
      '<div class="detail-line">' + UI.icon('users') + '<span>' + (entry.familyMembers ? entry.familyMembers + ' member(s)' : 'Members not recorded') + '</span></div>' +
      '<div class="detail-line">' + UI.icon('lock') + '<span>Personal phone hidden for privacy</span></div>' +
      '</div>' +
      '<div class="entity-footer">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="' + actionType + '" data-id="' + esc(entry.id) + '">View Permitted Details</button>' +
      (canAdmin()
        ? '<button type="button" class="icon-btn" title="Edit record" aria-label="Edit ' + esc(entry.unitCode) + '" data-action="' + editType + '" data-id="' + esc(entry.id) + '">' + UI.icon('edit') + '</button>'
        : '') +
      '</div>' +
      '</article>'
    );
  }

  function renderResidents(filters) {
    var dirAll = Store.getCommunityDirectory({});
    var dirOwnerCount = dirAll.filter(function (e) { return e.residentType === 'Apartment Owner'; }).length;
    var dirRentalCount = dirAll.filter(function (e) { return e.residentType === 'Rented Family'; }).length;
    var dirFiltered = Store.getCommunityDirectory({
      query: filters.dirQuery || '',
      building: filters.dirBuilding || 'all',
      residentType: filters.dirType || 'all'
    });
    var dirViewMode = filters.dirViewMode || 'grid';

    var dirBuildingOpts =
      '<option value="all"' + ((filters.dirBuilding || 'all') === 'all' ? ' selected' : '') + '>All Buildings</option>' +
      Store.getBuildings().map(function (b) {
        return '<option value="' + esc(b.id) + '"' + (filters.dirBuilding === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>';
      }).join('') +
      '<option value="rnt-bld-1"' + (filters.dirBuilding === 'rnt-bld-1' ? ' selected' : '') + '>Rental Building</option>';

    var dirTypeOpts =
      '<option value="all"' + ((filters.dirType || 'all') === 'all' ? ' selected' : '') + '>All Resident Types</option>' +
      '<option value="Apartment Owner"' + (filters.dirType === 'Apartment Owner' ? ' selected' : '') + '>Apartment Owners (' + dirOwnerCount + ')</option>' +
      '<option value="Rented Family"' + (filters.dirType === 'Rented Family' ? ' selected' : '') + '>Rented Families (' + dirRentalCount + ')</option>';

    var dirBodyHtml = '';
    if (!dirFiltered.length) {
      dirBodyHtml =
        '<div class="empty-state">' +
        '<div class="empty-icon">' + UI.icon('users') + '</div>' +
        '<h3 class="empty-title">No matching community directory entries</h3>' +
        '<p class="empty-desc">Clear the directory filters to view all 19 apartment owners and 3 rented families.</p>' +
        '</div>';
    } else if (dirViewMode === 'table') {
      dirBodyHtml =
        '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr><th>Unit</th><th>Building</th><th>Flat / House</th><th>Resident Name</th><th>Type</th><th>Actions</th></tr></thead>' +
        '<tbody>' +
        dirFiltered.map(function (e) {
          var isOwner = e.residentType === 'Apartment Owner';
          var viewAct = e.sourceType === 'flat' ? 'view-flat' : 'view-rental';
          var editAct = e.sourceType === 'flat' ? 'edit-flat' : 'edit-rental';
          return (
            '<tr>' +
            '<td><strong>' + esc(e.unitCode) + '</strong></td>' +
            '<td>' + esc(e.buildingName) + '</td>' +
            '<td>' + esc(e.unitNumber) + '</td>' +
            '<td>' + esc(e.displayName || 'Pending admin entry') + '</td>' +
            '<td><span class="badge ' + (isOwner ? 'badge-primary' : 'badge-info') + '">' + esc(e.residentType) + '</span></td>' +
            '<td><div class="card-action-group">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="' + viewAct + '" data-id="' + esc(e.id) + '">View</button>' +
            (canAdmin() ? '<button type="button" class="icon-btn" title="Edit" aria-label="Edit ' + esc(e.unitCode) + '" data-action="' + editAct + '" data-id="' + esc(e.id) + '">' + UI.icon('edit') + '</button>' : '') +
            '</div></td>' +
            '</tr>'
          );
        }).join('') +
        '</tbody></table></div>';
    } else {
      dirBodyHtml = '<div class="card-grid">' + dirFiltered.map(renderDirectoryEntryCard).join('') + '</div>';
    }

    var streets = Store.getStreetNames();
    var list = Store.filterResidents(Object.assign({}, filters, { allowPhoneSearch: canAdmin() }));
    var totalCount = Store.getStats().residentsCount;
    var viewMode = filters.viewMode || 'grid';
    var hasFilters =
      Boolean(filters.query) ||
      filters.street !== 'all' ||
      filters.householdType !== 'all' ||
      filters.status !== 'all' ||
      filters.role !== 'all';

    var streetOpts = '<option value="all">All Streets</option>' +
      streets.map(function (st) {
        return '<option value="' + esc(st) + '"' + (filters.street === st ? ' selected' : '') + '>' + esc(st) + '</option>';
      }).join('');

    var typeOpts = '<option value="all">All Types</option>' +
      HOUSEHOLD_TYPES.map(function (t) {
        return '<option value="' + esc(t) + '"' + (filters.householdType === t ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('');

    var statusOpts = '<option value="all">All Status</option>' +
      STATUS_OPTIONS.map(function (st) {
        return '<option value="' + esc(st) + '"' + (filters.status === st ? ' selected' : '') + '>' + esc(st) + '</option>';
      }).join('');

    var roleOpts =
      '<option value="all"' + (filters.role === 'all' ? ' selected' : '') + '>All Roles</option>' +
      '<option value="__committee__"' + (filters.role === '__committee__' ? ' selected' : '') + '>Committee Members</option>' +
      ALL_ROLES.map(function (role) {
        return '<option value="' + esc(role) + '"' + (filters.role === role ? ' selected' : '') + '>' + esc(role) + '</option>';
      }).join('');

    var sortOpts = [
      ['name-asc', 'Name: A–Z'],
      ['name-desc', 'Name: Z–A'],
      ['street', 'Street & Door No.'],
      ['door', 'Door No.'],
      ['recent', 'Recently Updated']
    ].map(function (pair) {
      return '<option value="' + pair[0] + '"' + (filters.sort === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
    }).join('');

    var bodyHtml = '';
    if (!list.length) {
      bodyHtml =
        '<div class="empty-state">' +
        '<div class="empty-icon">' + UI.icon('users') + '</div>' +
        '<h3 class="empty-title">No matching residents found</h3>' +
        '<p class="empty-desc">Try adjusting your search or filter criteria, or add a new household record to the directory.</p>' +
        (hasFilters
          ? '<button type="button" class="btn btn-secondary" data-action="reset-resident-filters">Clear Filters</button>'
          : '') +
        '</div>';
    } else if (viewMode === 'table') {
      var rowsHtml = list.map(function (r) {
        return (
          '<tr>' +
          '<td>' +
          '<div class="table-primary-cell">' +
          '<div class="avatar avatar-sm avatar-' + UI.avatarColor(r.name) + '">' + esc(UI.initials(r.name)) + '</div>' +
          '<div>' +
          '<button type="button" class="table-name-btn" data-action="view-resident" data-id="' + esc(r.id) + '">' + esc(r.name) + '</button>' +
          '<div class="table-sub">' + esc(r.occupation || r.householdType) + '</div>' +
          '</div>' +
          '</div>' +
          '</td>' +
          '<td><strong>' + esc(r.doorNo) + '</strong><div class="table-sub">' + esc(r.street) + '</div></td>' +
          '<td><span class="badge ' + (isCommittee(r.role) ? 'badge-accent' : 'badge-neutral') + '">' + esc(r.role) + '</span></td>' +
          '<td><span class="table-sub">' + (canAdmin() ? 'Private (edit only)' : 'Hidden for privacy') + '</span></td>' +
          '<td><span class="badge ' + statusBadgeClass(r.status) + '">' + esc(r.status) + '</span></td>' +
          '<td>' +
          '<div class="card-action-group">' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="view-resident" data-id="' + esc(r.id) + '">View</button>' +
          (canAdmin()
            ? '<button type="button" class="icon-btn" title="Edit resident" aria-label="Edit ' + esc(r.name) + '" data-action="edit-resident" data-id="' + esc(r.id) + '">' + UI.icon('edit') + '</button>' +
              '<button type="button" class="icon-btn" title="Delete resident" aria-label="Delete ' + esc(r.name) + '" data-action="delete-resident" data-id="' + esc(r.id) + '">' + UI.icon('trash') + '</button>'
            : '') +
          '</div>' +
          '</td>' +
          '</tr>'
        );
      }).join('');

      bodyHtml =
        '<div class="table-wrap">' +
        '<table class="data-table">' +
        '<thead><tr><th>Resident</th><th>Address</th><th>Role</th><th>Phone</th><th>Status</th><th>Actions</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
        '</table>' +
        '</div>';
    } else {
      var cardsHtml = list.map(function (r) {
        return renderResidentCard(r);
      }).join('');
      bodyHtml = '<div class="card-grid">' + cardsHtml + '</div>';
    }

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Community Directory</h1>' +
      '<p class="page-subtitle">Official permitted directory for the ' + dirOwnerCount + ' apartment owners and ' + dirRentalCount + ' rented families in Coimbatore → Senjerimalai.</p>' +
      '</div>' +
      '<div class="page-actions">' +
      (canAdmin() ? '<button type="button" class="btn btn-secondary" data-action="export-csv">' + UI.icon('download') + ' Export CSV</button>' : '') +
      (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="nav" data-view="manage">' + UI.icon('settings') + ' Admin Panel</button>' : '') +
      '</div>' +
      '</div>' +

      '<section class="kpi-grid" aria-label="Community directory counts">' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Total Directory Units</span><span class="kpi-icon navy">' + UI.icon('users') + '</span></div><div class="kpi-value">' + dirAll.length + '</div><div class="kpi-meta">' + dirOwnerCount + ' owners + ' + dirRentalCount + ' rented</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Apartment Owners</span><span class="kpi-icon blue">' + UI.icon('building') + '</span></div><div class="kpi-value">' + dirOwnerCount + '</div><div class="kpi-meta">B1: 7 · B2: 8 · B3: 4</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Rented Families</span><span class="kpi-icon sky">' + UI.icon('key') + '</span></div><div class="kpi-value">' + dirRentalCount + '</div><div class="kpi-meta">Rental Building (RB-H1–H3)</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Privacy Protected</span><span class="kpi-icon navy">' + UI.icon('lock') + '</span></div><div class="kpi-value" style="font-size:1rem;">No Calling</div><div class="kpi-meta">Personal numbers hidden</div></div>' +
      '</section>' +

      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<input type="search" class="filter-input" id="dir-filter-query" placeholder="Search unit code, building, flat/house no., name..." value="' + esc(filters.dirQuery || '') + '" aria-label="Search community directory">' +
      '<select class="filter-select" id="dir-filter-building" aria-label="Filter by building">' + dirBuildingOpts + '</select>' +
      '<select class="filter-select" id="dir-filter-type" aria-label="Filter by resident type">' + dirTypeOpts + '</select>' +
      '</div>' +
      '<div class="view-toggle" role="group" aria-label="Directory display mode">' +
      '<button type="button" class="' + (dirViewMode === 'grid' ? 'active' : '') + '" data-action="set-dir-view" data-mode="grid" aria-pressed="' + (dirViewMode === 'grid') + '">' + UI.icon('grid') + ' Cards</button>' +
      '<button type="button" class="' + (dirViewMode === 'table' ? 'active' : '') + '" data-action="set-dir-view" data-mode="table" aria-pressed="' + (dirViewMode === 'table') + '">' + UI.icon('list') + ' Table</button>' +
      '</div>' +
      '</div>' +
      '<div class="results-bar"><span>Showing <strong>' + dirFiltered.length + '</strong> of <strong>' + dirAll.length + '</strong> community units (no resident names are pre-invented)</span></div>' +
      dirBodyHtml +

      '<details class="panel" style="margin-top:var(--space-6);">' +
      '<summary class="panel-header" style="cursor:pointer;"><span class="panel-title">Neighborhood Street Register (' + totalCount + ' sample records)</span><span class="badge badge-warning">Legacy Sample Data</span></summary>' +
      '<div class="panel-body">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<input type="search" class="filter-input" id="res-filter-query" placeholder="Filter by name, door no., phone, blood group..." value="' + esc(filters.query) + '" aria-label="Filter residents">' +
      '<select class="filter-select" id="res-filter-street" aria-label="Filter by street">' + streetOpts + '</select>' +
      '<select class="filter-select" id="res-filter-type" aria-label="Filter by household type">' + typeOpts + '</select>' +
      '<select class="filter-select" id="res-filter-status" aria-label="Filter by residency status">' + statusOpts + '</select>' +
      '<select class="filter-select" id="res-filter-role" aria-label="Filter by role">' + roleOpts + '</select>' +
      '<select class="filter-select" id="res-filter-sort" aria-label="Sort residents">' + sortOpts + '</select>' +
      '</div>' +
      '<div class="view-toggle" role="group" aria-label="Display mode">' +
      '<button type="button" class="' + (viewMode === 'grid' ? 'active' : '') + '" data-action="set-resident-view" data-mode="grid" aria-pressed="' + (viewMode === 'grid') + '">' + UI.icon('grid') + ' Cards</button>' +
      '<button type="button" class="' + (viewMode === 'table' ? 'active' : '') + '" data-action="set-resident-view" data-mode="table" aria-pressed="' + (viewMode === 'table') + '">' + UI.icon('list') + ' Table</button>' +
      '</div>' +
      '</div>' +
      '<div class="results-bar">' +
      '<span>Showing <strong>' + list.length + '</strong> of <strong>' + totalCount + '</strong> street records</span>' +
      (hasFilters
        ? '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-resident-filters">Reset filters</button>'
        : '<span>Preserved from Prompt 1</span>') +
      '</div>' +
      bodyHtml +
      '</div>' +
      '</details>'
    );
  }

  function renderResidentCard(r) {
    return (
      '<article class="entity-card">' +
      '<div class="entity-head">' +
      '<div class="avatar avatar-' + UI.avatarColor(r.name) + '">' + esc(UI.initials(r.name)) + '</div>' +
      '<div class="entity-title-block">' +
      '<h3 class="entity-name">' + esc(r.name) + '</h3>' +
      '<div class="entity-sub">Door ' + esc(r.doorNo) + ' · ' + esc(r.street) + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge ' + statusBadgeClass(r.status) + '">' + esc(r.status) + '</span>' +
      '<span class="badge ' + (isCommittee(r.role) ? 'badge-accent' : 'badge-primary') + '">' + esc(r.role) + '</span>' +
      '<span class="badge badge-neutral">' + esc(r.householdType) + '</span>' +
      (r.bloodGroup ? '<span class="badge badge-danger">' + esc(r.bloodGroup) + '</span>' : '') +
      '</div>' +
      '<div class="entity-details">' +
      '<div class="detail-line">' + UI.icon('lock') + '<span>Personal phone hidden for privacy</span></div>' +
      (r.occupation ? '<div class="detail-line">' + UI.icon('briefcase') + '<span>' + esc(r.occupation) + '</span></div>' : '') +
      '<div class="detail-line">' + UI.icon('users') + '<span>' + (Number(r.familyCount) || 0) + ' family member(s)</span></div>' +
      '</div>' +
      '<div class="entity-footer">' +
      '<div class="card-action-group">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="view-resident" data-id="' + esc(r.id) + '">View Details</button>' +
      '</div>' +
      '<div class="card-action-group">' +
      (canAdmin()
        ? '<button type="button" class="icon-btn" title="Edit" aria-label="Edit ' + esc(r.name) + '" data-action="edit-resident" data-id="' + esc(r.id) + '">' + UI.icon('edit') + '</button>' +
          '<button type="button" class="icon-btn" title="Delete" aria-label="Delete ' + esc(r.name) + '" data-action="delete-resident" data-id="' + esc(r.id) + '">' + UI.icon('trash') + '</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  /* ======================== STREETS & BLOCKS ======================== */
  function renderStreets() {
    var summaries = Store.getStreetSummaries();
    var streetsRaw = Store.getAll('streets');
    var managedIds = {};
    streetsRaw.forEach(function (st) { managedIds[st.id] = true; });

    var cardsHtml = summaries.map(function (s) {
      var isManaged = Boolean(managedIds[s.id]);
      return (
        '<article class="entity-card">' +
        '<div class="entity-head">' +
        '<div class="avatar avatar-teal">' + esc(s.code.slice(0, 2).toUpperCase()) + '</div>' +
        '<div class="entity-title-block">' +
        '<h3 class="entity-name">' + esc(s.name) + '</h3>' +
        '<div class="entity-sub">' + esc(s.zone || 'Residential Block') + '</div>' +
        '</div>' +
        '</div>' +
        (s.description ? '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);">' + esc(s.description) + '</p>' : '') +
        '<div class="street-stats-row">' +
        '<div><div class="street-stat-val">' + s.households + '</div><div class="street-stat-lbl">Households</div></div>' +
        '<div><div class="street-stat-val">' + s.members + '</div><div class="street-stat-lbl">Members</div></div>' +
        '<div><div class="street-stat-val">' + s.owners + '/' + s.tenants + '</div><div class="street-stat-lbl">Own / Rent</div></div>' +
        '</div>' +
        '<div class="entity-details">' +
        '<div class="detail-line">' + UI.icon('award') + '<span>Coordinator: ' + esc(s.coordinator || 'Not assigned') + '</span></div>' +
        '</div>' +
        '<div class="entity-footer">' +
        '<div class="card-action-group">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="filter-street" data-street="' + esc(s.name) + '">View Residents</button>' +
        (canAdmin() ? '<button type="button" class="btn btn-secondary btn-sm" data-action="new-resident" data-street="' + esc(s.name) + '">' + UI.icon('plus') + ' Add</button>' : '') +
        '</div>' +
        (isManaged && canAdmin()
          ? '<div class="card-action-group">' +
            '<button type="button" class="icon-btn" title="Edit street" aria-label="Edit ' + esc(s.name) + '" data-action="edit-street" data-id="' + esc(s.id) + '">' + UI.icon('edit') + '</button>' +
            '<button type="button" class="icon-btn" title="Delete street" aria-label="Delete ' + esc(s.name) + '" data-action="delete-street" data-id="' + esc(s.id) + '">' + UI.icon('trash') + '</button>' +
            '</div>'
          : (isManaged ? '' : '<span class="badge badge-neutral">Unlisted</span>')) +
        '</div>' +
        '</article>'
      );
    }).join('');

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Streets &amp; Blocks</h1>' +
      '<p class="page-subtitle">Organize Senjerimalai by street, lane, or residential cluster for rapid lookup.</p>' +
      '</div>' +
      '<div class="page-actions">' +
      (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="new-street">' + UI.icon('plus') + ' Add Street / Block</button>' : '') +
      '</div>' +
      '</div>' +
      '<div class="card-grid">' + cardsHtml + '</div>'
    );
  }

  /* ======================== LOCAL SERVICES ======================== */
  /* ======================== CALL PORTAL (Prompts 15 & 16) ======================== */
  function renderCallPortalProviderCard(p) {
    var rSum = Store.getProviderRatingSummary(p);
    var isVerified = UI.isVerifiedProvider(p);
    return (
      '<article class="entity-card">' +
      '<div class="entity-head">' +
      '<div class="avatar avatar-blue">' + esc(p.code.replace('SP-', '')) + '</div>' +
      '<div class="entity-title-block">' +
      '<h3 class="entity-name">' + esc(p.name) + '</h3>' +
      '<div class="entity-sub">' + esc(p.category + ' · ' + p.code) + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="rating-inline">' +
      (rSum.count ? UI.renderStars(rSum.average) + ' <span>' + rSum.average.toFixed(1) + ' (' + rSum.count + ')</span>' : '<span>No ratings yet</span>') +
      (rSum.isDemoOnly ? '<span class="badge badge-warning">Demo Rating</span>' : '') +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge badge-info">' + esc(p.availability) + '</span>' +
      (p.isDemo ? '<span class="badge badge-warning">Demo Profile</span>' : '') +
      (isVerified ? '<span class="badge badge-success">Verified</span>' : '<span class="badge badge-neutral">Unverified</span>') +
      '</div>' +
      '<div class="entity-details">' +
      '<div class="detail-line">' + UI.icon('clock') + '<span>' + esc(p.hours) + '</span></div>' +
      '<div class="detail-line">' + UI.icon('briefcase') + '<span>' + esc(p.specialties || p.category) + '</span></div>' +
      '<div class="detail-line">' + UI.icon('phone') + '<span>' + esc(isVerified ? UI.formatPhone(p.phone) : p.placeholderContact) + '</span></div>' +
      '</div>' +
      '<div class="entity-footer">' +
      '<div class="card-action-group">' +
      (isVerified
        ? '<a class="btn btn-primary btn-sm" href="' + esc(UI.telHref(p.phone)) + '">' + UI.icon('phone') + ' Call Now</a>'
        : '<button type="button" class="btn btn-secondary btn-sm" disabled title="Enabled once Administrator verifies a real phone number">' + UI.icon('phone') + ' Call Now</button>') +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="view-provider" data-id="' + esc(p.id) + '">Profile</button>' +
      '</div>' +
      (canAdmin()
        ? '<button type="button" class="icon-btn" title="Edit / Verify provider" aria-label="Edit ' + esc(p.name) + '" data-action="edit-provider" data-id="' + esc(p.id) + '">' + UI.icon('edit') + '</button>'
        : '') +
      '</div>' +
      '</article>'
    );
  }

  function renderCallPortal(activeCategoryId) {
    var cats = Store.getProviderCategories();
    if (activeCategoryId && activeCategoryId !== 'all') {
      var cat = cats.find(function (c) { return c.id === activeCategoryId; });
      if (cat) {
        var providers = Store.getProviders({ categoryId: cat.id });
        var cards = providers.map(renderCallPortalProviderCard).join('');
        return (
          '<div class="page-header">' +
          '<div>' +
          '<button type="button" class="btn btn-ghost btn-sm" style="margin-bottom:8px;padding-left:0;" data-action="back-call-portal">← Back to All 7 Categories</button>' +
          '<h1 class="page-title">' + esc(cat.name) + ' Providers</h1>' +
          '<p class="page-subtitle">' + esc(cat.description) + ' Showing ' + providers.length + ' individual provider(s) · ' + cat.verifiedCount + ' verified for calling.</p>' +
          '</div>' +
          '<div class="badge-row">' +
          '<span class="badge badge-primary">' + providers.length + ' Providers</span>' +
          '<span class="badge ' + (cat.verifiedCount > 0 ? 'badge-success' : 'badge-neutral') + '">' + cat.verifiedCount + ' Verified</span>' +
          '</div>' +
          '</div>' +
          '<div class="form-alert" role="note"><strong>Privacy &amp; Verification:</strong> Call Now activates only after an Administrator enters and verifies a real provider phone number. Unverified demo listings stay disabled.</div>' +
          '<div class="card-grid">' + cards + '</div>'
        );
      }
    }

    var stats = Store.getStats();
    var tones = ['', 'tone-sky', 'tone-indigo', 'tone-navy'];

    var cardsHtml = cats.map(function (c, i) {
      var tone = tones[i % tones.length];
      return (
        '<button type="button" class="portal-cat-card ' + tone + '" data-action="open-call-category" data-cat-id="' + esc(c.id) + '">' +
        '<div class="portal-cat-head">' +
        '<span class="portal-cat-icon ' + tone + '">' + UI.icon(c.icon || 'wrench') + '</span>' +
        '<div>' +
        '<div class="portal-cat-count">' + c.providerCount + '</div>' +
        '<div class="portal-cat-count-label">' + (c.providerCount === 1 ? 'Provider' : 'Providers') + '</div>' +
        '</div>' +
        '</div>' +
        '<h2 class="portal-cat-title">' + esc(c.name) + '</h2>' +
        '<p class="portal-cat-desc">' + esc(c.description) + '</p>' +
        '<div class="portal-cat-footer">' +
        '<span class="badge ' + (c.verifiedCount > 0 ? 'badge-success' : 'badge-neutral') + '">' + c.verifiedCount + ' verified</span>' +
        '<span>View Providers →</span>' +
        '</div>' +
        '</button>'
      );
    }).join('');

    return (
      '<section class="call-portal-hero">' +
      '<div>' +
      '<div class="hero-eyebrow">' + UI.icon('lock') + ' ' + esc(Store.getFixedLocation().label) + ' · Verified Calling</div>' +
      '<h1 class="hero-title" style="font-size:clamp(1.4rem,2.6vw,1.9rem);">Service Call Portal</h1>' +
      '<p class="hero-desc">Choose any of the ' + cats.length + ' service categories below to browse providers (' + stats.providersCount + ' total). Call Now is enabled only for Administrator-verified provider numbers.</p>' +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge" style="background:rgba(255,255,255,0.18);color:#fff;padding:6px 12px;font-size:0.78rem;">' + cats.length + ' Categories</span>' +
      '<span class="badge" style="background:rgba(255,255,255,0.18);color:#fff;padding:6px 12px;font-size:0.78rem;">' + stats.verifiedProvidersCount + ' Verified</span>' +
      '</div>' +
      '</section>' +
      '<section class="call-portal-grid" aria-label="Service Call Categories">' + cardsHtml + '</section>'
    );
  }

  /* ======================== SERVICE CATEGORIES & 36 PROVIDERS (Prompt 12) ======================== */
  function renderServices(filters) {
    var providerCats = Store.getProviderCategories();
    var allProviders = Store.getProviders({});
    var selectedCatId = filters.providerCategoryId || 'all';
    var pQuery = filters.providerQuery || '';
    var filteredProviders = Store.getProviders({
      categoryId: selectedCatId,
      query: pQuery
    });

    var categorySummaryCards = providerCats.map(function (c) {
      var active = selectedCatId === c.id;
      return (
        '<button type="button" class="kpi-card' + (active ? ' active-cat-card' : '') + '" data-action="provider-cat" data-cat-id="' + esc(c.id) + '">' +
        '<div class="kpi-top"><span class="kpi-label">' + esc(c.name) + '</span><span class="kpi-icon blue">' + UI.icon(c.icon || 'wrench') + '</span></div>' +
        '<div class="kpi-value">' + c.providerCount + '</div>' +
        '<div class="kpi-meta">' + c.verifiedCount + ' verified · ' + esc(c.description) + '</div>' +
        '</button>'
      );
    }).join('');

    var providerPills =
      '<button type="button" class="filter-pill ' + (selectedCatId === 'all' ? 'active' : '') + '" data-action="provider-cat" data-cat-id="all">All (' + allProviders.length + ')</button>' +
      providerCats.map(function (c) {
        return (
          '<button type="button" class="filter-pill ' + (selectedCatId === c.id ? 'active' : '') + '" data-action="provider-cat" data-cat-id="' + esc(c.id) + '">' +
          esc(c.name) + ' (' + c.providerCount + ')' +
          '</button>'
        );
      }).join('');

    var providerListHtml = filteredProviders.length
      ? '<div class="card-grid">' +
        filteredProviders.map(function (p) {
          var rSum = Store.getProviderRatingSummary(p);
          var isVerified = UI.isVerifiedProvider(p);
          return (
            '<article class="entity-card">' +
            '<div class="entity-head">' +
            '<div class="avatar avatar-blue">' + esc(p.code.replace('SP-', '')) + '</div>' +
            '<div class="entity-title-block">' +
            '<h3 class="entity-name">' + esc(p.name) + '</h3>' +
            '<div class="entity-sub">' + esc(p.category + ' · ' + p.code) + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="rating-inline">' +
            (rSum.count ? UI.renderStars(rSum.average) + ' <span>' + rSum.average.toFixed(1) + ' (' + rSum.count + ')</span>' : '<span>No ratings yet</span>') +
            (rSum.isDemoOnly ? '<span class="badge badge-warning">Demo Rating</span>' : '') +
            '</div>' +
            '<div class="badge-row">' +
            '<span class="badge badge-info">' + esc(p.category) + '</span>' +
            '<span class="badge badge-neutral">' + esc(p.availability) + '</span>' +
            (p.isDemo ? '<span class="badge badge-warning">Demo</span>' : '') +
            (isVerified ? '<span class="badge badge-success">Verified</span>' : '<span class="badge badge-neutral">Unverified</span>') +
            '</div>' +
            '<div class="entity-details">' +
            '<div class="detail-line">' + UI.icon('clock') + '<span>' + esc(p.hours) + '</span></div>' +
            '<div class="detail-line">' + UI.icon('briefcase') + '<span>' + esc(p.specialties || p.category) + '</span></div>' +
            '<div class="detail-line">' + UI.icon('phone') + '<span>' + esc(isVerified ? UI.formatPhone(p.phone) : p.placeholderContact) + '</span></div>' +
            '</div>' +
            '<div class="entity-footer">' +
            '<div class="card-action-group">' +
            (isVerified
              ? '<a class="btn btn-primary btn-sm" href="' + esc(UI.telHref(p.phone)) + '">' + UI.icon('phone') + ' Call Now</a>'
              : '<button type="button" class="btn btn-secondary btn-sm" disabled title="Unverified demo contact">' + UI.icon('phone') + ' Call Now</button>') +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="view-provider" data-id="' + esc(p.id) + '">View Profile</button>' +
            '</div>' +
            (canAdmin()
              ? '<div class="card-action-group">' +
                '<button type="button" class="icon-btn" title="Edit / Verify provider" aria-label="Edit ' + esc(p.name) + '" data-action="edit-provider" data-id="' + esc(p.id) + '">' + UI.icon('edit') + '</button>' +
                '<button type="button" class="icon-btn" title="Delete provider" aria-label="Delete ' + esc(p.name) + '" data-action="delete-provider" data-id="' + esc(p.id) + '">' + UI.icon('trash') + '</button>' +
                '</div>'
              : '') +
            '</div>' +
            '</article>'
          );
        }).join('') +
        '</div>'
      : '<div class="empty-state"><div class="empty-icon">' + UI.icon('wrench') + '</div><h3 class="empty-title">No matching providers</h3><p class="empty-desc">Try another service category or search term.</p></div>';

    var categories = Store.getServiceCategories();
    var list = Store.filterServices(filters);
    var activeCat = filters.category || 'all';

    var pillsHtml =
      '<button type="button" class="filter-pill ' + (activeCat === 'all' ? 'active' : '') + '" data-action="service-cat" data-category="all">All</button>' +
      categories.map(function (cat) {
        return (
          '<button type="button" class="filter-pill ' + (activeCat === cat ? 'active' : '') + '" data-action="service-cat" data-category="' + esc(cat) + '">' +
          esc(cat) +
          '</button>'
        );
      }).join('');

    var bodyHtml = list.length
      ? '<div class="card-grid">' + list.map(renderServiceCard).join('') + '</div>'
      : '<div class="empty-state">' +
        '<div class="empty-icon">' + UI.icon('wrench') + '</div>' +
        '<h3 class="empty-title">No matching services</h3>' +
        '<p class="empty-desc">Try another category or add a trusted local vendor for Senjerimalai residents.</p>' +
        (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="new-service">' + UI.icon('plus') + ' Add Service</button>' : '') +
        '</div>';

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Service Categories &amp; Providers</h1>' +
      '<p class="page-subtitle">' + providerCats.length + ' service categories with ' + allProviders.length + ' demo providers for Coimbatore → Senjerimalai.</p>' +
      '</div>' +
      '<div class="page-actions">' +
      (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="new-provider">' + UI.icon('plus') + ' Add Provider</button>' : '') +
      '</div>' +
      '</div>' +

      '<section class="card-grid" style="margin-bottom:var(--space-5);" aria-label="7 Service Categories">' +
      categorySummaryCards +
      '</section>' +

      '<div class="toolbar">' +
      '<input type="search" class="filter-input" id="prv-filter-query" placeholder="Search 36 service providers by name, code, or category..." value="' + esc(pQuery) + '" aria-label="Search service providers">' +
      '</div>' +
      '<div class="pill-row" role="group" aria-label="Filter provider categories">' + providerPills + '</div>' +
      '<div class="results-bar"><span>Showing <strong>' + filteredProviders.length + '</strong> of <strong>' + allProviders.length + '</strong> providers (demo profiles — contacts inactive until verified by Admin)</span></div>' +
      providerListHtml +

      '<details class="panel" style="margin-top:var(--space-6);">' +
      '<summary class="panel-header" style="cursor:pointer;"><span class="panel-title">Neighborhood Vendor Directory (' + list.length + ' sample listings)</span><span class="badge badge-warning">Legacy Sample Data</span></summary>' +
      '<div class="panel-body">' +
      '<div class="toolbar">' +
      '<input type="search" class="filter-input" id="srv-filter-query" placeholder="Search services, contact person, street..." value="' + esc(filters.query) + '" aria-label="Search local services">' +
      '</div>' +
      '<div class="pill-row" role="group" aria-label="Service categories">' + pillsHtml + '</div>' +
      '<div class="results-bar"><span>Showing <strong>' + list.length + '</strong> local service listing(s)</span></div>' +
      bodyHtml +
      '</div>' +
      '</details>'
    );
  }

  function renderServiceCard(s) {
    return (
      '<article class="entity-card">' +
      '<div class="entity-head">' +
      '<div class="avatar avatar-blue">' + esc(UI.initials(s.name)) + '</div>' +
      '<div class="entity-title-block">' +
      '<h3 class="entity-name">' + esc(s.name) + '</h3>' +
      '<div class="entity-sub">' + esc(s.contactPerson || s.category) + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge badge-info">' + esc(s.category) + '</span>' +
      '<span class="badge badge-success">' + esc(s.availability || 'Daily') + '</span>' +
      '</div>' +
      '<div class="entity-details">' +
      '<div class="detail-line">' + UI.icon('phone') + '<span>Unverified sample listing (no public calling)</span></div>' +
      '<div class="detail-line">' + UI.icon('map') + '<span>' + esc(s.street || 'Senjerimalai') + '</span></div>' +
      (s.hours ? '<div class="detail-line">' + UI.icon('clock') + '<span>' + esc(s.hours) + '</span></div>' : '') +
      '</div>' +
      (s.notes ? '<p style="margin:0;font-size:var(--text-xs);color:var(--text-muted);">' + esc(s.notes) + '</p>' : '') +
      '<div class="entity-footer">' +
      '<div class="card-action-group">' +
      '<button type="button" class="btn btn-secondary btn-sm" disabled title="Residents can call only Admin-verified service providers in the Call Portal">' + UI.icon('phone') + ' Unverified</button>' +
      '</div>' +
      '<div class="card-action-group">' +
      (canAdmin()
        ? '<button type="button" class="icon-btn" title="Edit service" aria-label="Edit ' + esc(s.name) + '" data-action="edit-service" data-id="' + esc(s.id) + '">' + UI.icon('edit') + '</button>' +
          '<button type="button" class="icon-btn" title="Delete service" aria-label="Delete ' + esc(s.name) + '" data-action="delete-service" data-id="' + esc(s.id) + '">' + UI.icon('trash') + '</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  /* ======================== EMERGENCY HELP (Prompt 21) ======================== */
  function renderEmergency(filters) {
    var loc = Store.getFixedLocation();
    var categories = Store.getEmergencyCategories();
    var list = Store.filterEmergency(filters);
    var activeCat = filters.category || 'all';

    var pillsHtml =
      '<button type="button" class="filter-pill ' + (activeCat === 'all' ? 'active' : '') + '" data-action="emg-cat" data-category="all">All</button>' +
      categories.map(function (cat) {
        return (
          '<button type="button" class="filter-pill ' + (activeCat === cat ? 'active' : '') + '" data-action="emg-cat" data-category="' + esc(cat) + '">' +
          esc(cat) +
          '</button>'
        );
      }).join('');

    var bodyHtml = list.length
      ? '<div class="card-grid">' + list.map(renderEmergencyCard).join('') + '</div>'
      : '<div class="empty-state">' +
        '<div class="empty-icon">' + UI.icon('shield') + '</div>' +
        '<h3 class="empty-title">No matching emergency contacts</h3>' +
        '<p class="empty-desc">Clear the filter or add a local civic/emergency helpline.</p>' +
        '</div>';

    var emergencyAddress = loc.locality + ', ' + loc.taluk + ', ' + loc.city + ', ' + loc.state + ' ' + loc.pincode;

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Emergency Help</h1>' +
      '<p class="page-subtitle">Direct access to India\'s 112 unified emergency helpline, Ambulance, Fire, Police, and local civic contacts.</p>' +
      '</div>' +
      '<div class="page-actions">' +
      (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="new-emergency">' + UI.icon('plus') + ' Add Contact</button>' : '') +
      '</div>' +
      '</div>' +

      '<section class="sos-hero-card" aria-label="India 112 Emergency Helpline">' +
      '<div>' +
      '<div class="hero-eyebrow" style="margin-bottom:8px;">' + UI.icon('shield') + ' India Unified Emergency Helpline · 24×7</div>' +
      '<div class="sos-number-xl">112</div>' +
      '<p style="margin:6px 0 0;font-size:var(--text-sm);color:#fee2e2;">Single free emergency number for Police, Ambulance, and Fire &amp; Rescue across India.</p>' +
      '<p style="margin:4px 0 0;font-size:var(--text-xs);color:#fecaca;">Share location: <strong>' + esc(loc.label) + '</strong> (' + esc(loc.pincode) + ')</p>' +
      '</div>' +
      '<div class="card-action-group">' +
      '<a class="btn" style="background:#ffffff;color:#b91c1c;min-height:46px;padding:0 22px;font-size:var(--text-base);" href="tel:112">' + UI.icon('phone') + ' Call 112 Now</a>' +
      '<button type="button" class="btn" style="background:rgba(255,255,255,0.18);border-color:rgba(255,255,255,0.4);color:#ffffff;min-height:46px;" data-action="copy" data-value="' + esc(emergencyAddress) + '" data-label="Emergency address">' + UI.icon('copy') + ' Copy Location</button>' +
      '</div>' +
      '</section>' +

      '<section class="sos-trio-grid" aria-label="Ambulance, Fire and Police quick assistance">' +
      '<article class="sos-quick-card">' +
      '<div class="badge-row"><span class="badge badge-danger">Medical Emergency</span></div>' +
      '<h2 class="entity-name">Ambulance &amp; Medical Rescue</h2>' +
      '<div class="sos-quick-num">108</div>' +
      '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);">Free 24×7 emergency ambulance dispatch serving Senjerimalai / Sulur.</p>' +
      '<div style="margin-top:auto;padding-top:8px;"><a class="btn btn-danger btn-sm" href="tel:108">' + UI.icon('phone') + ' Call Ambulance (108)</a></div>' +
      '</article>' +
      '<article class="sos-quick-card fire">' +
      '<div class="badge-row"><span class="badge badge-warning">Fire &amp; Rescue</span></div>' +
      '<h2 class="entity-name">Fire &amp; Rescue Service</h2>' +
      '<div class="sos-quick-num">101</div>' +
      '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);">Report fire hazards, gas leaks, or urgent rescue situations immediately.</p>' +
      '<div style="margin-top:auto;padding-top:8px;"><a class="btn btn-primary btn-sm" style="background:#d97706;" href="tel:101">' + UI.icon('phone') + ' Call Fire (101)</a></div>' +
      '</article>' +
      '<article class="sos-quick-card police">' +
      '<div class="badge-row"><span class="badge badge-primary">Police Assistance</span></div>' +
      '<h2 class="entity-name">Police Control Room</h2>' +
      '<div class="sos-quick-num">100</div>' +
      '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);">Immediate police support for safety, theft, or community emergencies.</p>' +
      '<div style="margin-top:auto;padding-top:8px;"><a class="btn btn-primary btn-sm" href="tel:100">' + UI.icon('phone') + ' Call Police (100)</a></div>' +
      '</article>' +
      '</section>' +

      '<h2 class="search-section-title" style="margin-bottom:var(--space-3);">' + UI.icon('shield') + ' All Emergency &amp; Civic Helplines</h2>' +
      '<div class="pill-row" role="group" aria-label="Emergency categories">' + pillsHtml + '</div>' +
      bodyHtml
    );
  }

  function renderEmergencyCard(e) {
    var critical = e.priority === 'Critical';
    return (
      '<article class="entity-card emergency-card ' + (critical ? 'priority-critical' : '') + '">' +
      '<div class="entity-head">' +
      '<div class="entity-title-block">' +
      '<div class="badge-row" style="margin-bottom:6px;">' +
      '<span class="badge ' + priorityBadgeClass(e.priority) + '">' + esc(e.priority || 'Normal') + '</span>' +
      '<span class="badge badge-neutral">' + esc(e.category) + '</span>' +
      '</div>' +
      '<h3 class="entity-name">' + esc(e.name) + '</h3>' +
      '<div class="emergency-number">' + esc(e.number) + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="entity-details">' +
      '<div class="detail-line">' + UI.icon('clock') + '<span>' + esc(e.availability || '24×7') + '</span></div>' +
      (e.address ? '<div class="detail-line">' + UI.icon('map') + '<span>' + esc(e.address) + '</span></div>' : '') +
      '</div>' +
      (e.notes ? '<p style="margin:0;font-size:var(--text-xs);color:var(--text-muted);">' + esc(e.notes) + '</p>' : '') +
      '<div class="entity-footer">' +
      '<div class="card-action-group">' +
      '<a class="btn ' + (critical ? 'btn-danger' : 'btn-primary') + ' btn-sm" href="' + esc(UI.telHref(e.number)) + '">' + UI.icon('phone') + ' Call Now</a>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="copy" data-value="' + esc(e.number) + '" data-label="Helpline">' + UI.icon('copy') + ' Copy</button>' +
      '</div>' +
      '<div class="card-action-group">' +
      (canAdmin()
        ? '<button type="button" class="icon-btn" title="Edit contact" aria-label="Edit ' + esc(e.name) + '" data-action="edit-emergency" data-id="' + esc(e.id) + '">' + UI.icon('edit') + '</button>' +
          '<button type="button" class="icon-btn" title="Delete contact" aria-label="Delete ' + esc(e.name) + '" data-action="delete-emergency" data-id="' + esc(e.id) + '">' + UI.icon('trash') + '</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  /* ======================== MANAGE DATA & ACCOUNTS ======================== */
  function renderManage() {
    var community = Store.getCommunity();
    var stats = Store.getStats();
    var storageOk = Store.isStorageAvailable();
    var admin = canAdmin();
    var currentUser = Auth ? Auth.getCurrentUser() : null;
    var roleMeta = Auth && currentUser ? Auth.getRoleMeta(currentUser.role) : null;

    var accountPanel = currentUser
      ? '<section class="panel" style="margin-bottom:var(--space-4);">' +
        '<div class="panel-header"><h2 class="panel-title">Your Account &amp; Access</h2>' +
        '<span class="badge ' + esc(roleMeta.badgeClass) + '">' + esc(roleMeta.label) + '</span></div>' +
        '<div class="panel-body">' +
        '<dl class="info-kv-list">' +
        '<div class="info-kv-row"><dt>Signed In As</dt><dd>' + esc(currentUser.name) + '</dd></div>' +
        '<div class="info-kv-row"><dt>Email</dt><dd>' + esc(currentUser.email) + '</dd></div>' +
        '<div class="info-kv-row"><dt>Unit / Flat Ref</dt><dd>' + esc(currentUser.unitRef || 'Not assigned') + '</dd></div>' +
        '<div class="info-kv-row"><dt>Access Level</dt><dd>' + esc(roleMeta.description) + '</dd></div>' +
        '</dl>' +
        '<div class="manage-actions">' +
        '<button type="button" class="btn btn-secondary" data-action="open-account">' + UI.icon('key') + ' Change Password</button>' +
        '<button type="button" class="btn btn-danger-soft" data-action="logout">' + UI.icon('logout') + ' Sign Out</button>' +
        '</div>' +
        '</div>' +
        '</section>'
      : '';

    var usersHtml = '';
    if (admin && Auth) {
      var users = Auth.listUsers();
      usersHtml =
        '<section class="panel" style="margin-top:var(--space-4);">' +
        '<div class="panel-header"><h2 class="panel-title">User Accounts &amp; Roles (' + users.length + ')</h2>' +
        '<span class="badge badge-primary">Admin Only</span></div>' +
        '<div class="panel-body">' +
        '<p style="margin:0 0 var(--space-3);color:var(--text-secondary);font-size:var(--text-xs);">New self-registrations default to <strong>Resident</strong>. Promote trusted members to Owner / Coordinator or Administrator here.</p>' +
        '<div class="user-list">' +
        users.map(function (u) {
          var isSelf = currentUser && u.id === currentUser.id;
          return (
            '<div class="user-list-row">' +
            '<div class="user-list-info">' +
            '<div class="avatar avatar-sm avatar-' + UI.avatarColor(u.name) + '">' + esc(UI.initials(u.name)) + '</div>' +
            '<div>' +
            '<div style="font-size:var(--text-sm);font-weight:700;color:var(--text-primary);">' + esc(u.name) + (isSelf ? ' <span class="badge badge-success">You</span>' : '') + (u.isDemo ? ' <span class="badge badge-warning">Demo</span>' : '') + '</div>' +
            '<div style="font-size:var(--text-xs);color:var(--text-muted);">' + esc(u.email) + (u.unitRef ? ' · ' + esc(u.unitRef) : '') + '</div>' +
            '</div>' +
            '</div>' +
            '<div class="user-list-controls">' +
            '<select class="filter-select" style="min-width:165px;" data-user-role-select="' + esc(u.id) + '" aria-label="Role for ' + esc(u.name) + '"' + (isSelf ? ' disabled' : '') + '>' +
            '<option value="resident"' + (u.role === 'resident' ? ' selected' : '') + '>Resident</option>' +
            '<option value="coordinator"' + (u.role === 'coordinator' ? ' selected' : '') + '>Owner / Coordinator</option>' +
            '<option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>Administrator</option>' +
            '</select>' +
            (!isSelf
              ? '<button type="button" class="icon-btn" title="Remove account" aria-label="Remove ' + esc(u.name) + '" data-action="delete-user" data-id="' + esc(u.id) + '">' + UI.icon('trash') + '</button>'
              : '') +
            '</div>' +
            '</div>'
          );
        }).join('') +
        '</div>' +
        '</div>' +
        '</section>';
    }

    var adminToolsHtml = admin
      ? '<section class="panel" style="margin-bottom:var(--space-4);">' +
        '<div class="panel-header"><h2 class="panel-title">Admin Management Console</h2><span class="badge badge-primary">Admin Only</span></div>' +
        '<div class="panel-body">' +
        '<p style="margin:0;color:var(--text-secondary);font-size:var(--text-sm);">Only authorized Administrators can add, edit, or delete apartment, rental, resident, and service-provider records.</p>' +
        '<div class="manage-actions">' +
        '<button type="button" class="btn btn-primary" data-action="new-resident">' + UI.icon('plus') + ' Add Resident Record</button>' +
        '<button type="button" class="btn btn-secondary" data-action="nav" data-view="apartments">' + UI.icon('building') + ' Manage Apartments (30)</button>' +
        '<button type="button" class="btn btn-secondary" data-action="nav" data-view="rentals">' + UI.icon('key') + ' Manage Rentals (6)</button>' +
        '<button type="button" class="btn btn-secondary" data-action="new-provider">' + UI.icon('wrench') + ' Add Service Provider</button>' +
        '<button type="button" class="btn btn-secondary" data-action="new-emergency">' + UI.icon('shield') + ' Add Civic Contact</button>' +
        '<button type="button" class="btn btn-secondary" data-action="new-street">' + UI.icon('map') + ' Add Street</button>' +
        '</div>' +
        '</div>' +
        '</section>' +
        '<div class="manage-grid">' +
        '<section class="panel">' +
        '<div class="panel-header"><h2 class="panel-title">Export &amp; Backup</h2></div>' +
        '<div class="panel-body">' +
        '<p style="margin:0;color:var(--text-secondary);font-size:var(--text-sm);">Download a printable spreadsheet of resident records (CSV) or save a complete JSON backup including streets, services, and emergency contacts.</p>' +
        '<div class="manage-actions">' +
        '<button type="button" class="btn btn-primary" data-action="export-csv">' + UI.icon('download') + ' Export Residents CSV</button>' +
        '<button type="button" class="btn btn-secondary" data-action="export-json">' + UI.icon('download') + ' Backup All (JSON)</button>' +
        '</div>' +
        '</div>' +
        '</section>' +

        '<section class="panel">' +
        '<div class="panel-header"><h2 class="panel-title">Restore &amp; Reset</h2></div>' +
        '<div class="panel-body">' +
        '<p style="margin:0;color:var(--text-secondary);font-size:var(--text-sm);">Restore records from a previously exported Connecta JSON backup file, or reset back to the initial Senjerimalai sample directory.</p>' +
        '<div class="manage-actions">' +
        '<button type="button" class="btn btn-secondary" data-action="import-json">' + UI.icon('upload') + ' Import JSON Backup</button>' +
        '<button type="button" class="btn btn-danger-soft" data-action="reset-data">' + UI.icon('refresh') + ' Reset Sample Data</button>' +
        '</div>' +
        '</div>' +
        '</section>' +
        '</div>'
      : '<div class="form-alert" role="note">Data export, import, reset, and role assignment are restricted to authorized <strong>Administrators</strong>.</div>';

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Manage Account &amp; Data</h1>' +
      '<p class="page-subtitle">Your Connecta access role, password settings, and community data controls.</p>' +
      '</div>' +
      '</div>' +

      accountPanel +
      adminToolsHtml +

      '<div class="manage-grid" style="margin-top:var(--space-4);">' +
      '<section class="panel">' +
      '<div class="panel-header"><h2 class="panel-title">Directory Inventory</h2></div>' +
      '<div class="panel-body">' +
      '<dl class="info-kv-list">' +
      '<div class="info-kv-row"><dt>Households / Residents</dt><dd>' + stats.residentsCount + '</dd></div>' +
      '<div class="info-kv-row"><dt>Total Recorded Members</dt><dd>' + stats.totalMembers + '</dd></div>' +
      '<div class="info-kv-row"><dt>Streets &amp; Blocks</dt><dd>' + stats.streetsCount + '</dd></div>' +
      '<div class="info-kv-row"><dt>Local Services</dt><dd>' + stats.servicesCount + '</dd></div>' +
      '<div class="info-kv-row"><dt>Emergency &amp; Civic</dt><dd>' + stats.emergencyCount + '</dd></div>' +
      '</dl>' +
      '</div>' +
      '</section>' +

      '<section class="panel">' +
      '<div class="panel-header"><h2 class="panel-title">Community &amp; Storage Status</h2></div>' +
      '<div class="panel-body">' +
      '<dl class="info-kv-list">' +
      '<div class="info-kv-row"><dt>Community</dt><dd>' + esc(community.name) + '</dd></div>' +
      '<div class="info-kv-row"><dt>Fixed Location</dt><dd>' + esc(community.locationLabel + ' (' + community.pincode + ')') + ' <span class="badge badge-primary">Locked</span></dd></div>' +
      '<div class="info-kv-row"><dt>Persistence</dt><dd>' + (global.Connecta.API && global.Connecta.API.isOnline() ? 'Shared SQLite Database (Synced)' : (storageOk ? 'Browser localStorage (Offline mode)' : 'Session memory only')) + '</dd></div>' +
      '<div class="info-kv-row"><dt>Storage Key</dt><dd><code>' + esc(Store.STORAGE_KEY) + '</code></dd></div>' +
      '</dl>' +
      '</div>' +
      '</section>' +
      '</div>' +
      usersHtml
    );
  }

  /* ======================== GLOBAL SEARCH ======================== */
  function renderGlobalSearch(query) {
    var results = Store.globalSearch(query, { allowPhoneSearch: canAdmin() });
    var dirHits = results.directory || [];
    var total = dirHits.length + results.residents.length + results.services.length + results.emergency.length;

    if (!total) {
      return (
        '<div class="page-header">' +
        '<div><h1 class="page-title">Search Results</h1>' +
        '<p class="page-subtitle">No entries matched "' + esc(query) + '".</p></div>' +
        '<button type="button" class="btn btn-secondary" data-action="clear-global-search">Clear Search</button>' +
        '</div>' +
        '<div class="empty-state">' +
        '<div class="empty-icon">' + UI.icon('search') + '</div>' +
        '<h3 class="empty-title">Nothing found</h3>' +
        '<p class="empty-desc">Try searching by resident name, door number, street name, occupation, phone number, or service category.</p>' +
        '</div>'
      );
    }

    var html =
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Search: "' + esc(query) + '"</h1>' +
      '<p class="page-subtitle">Found <strong>' + total + '</strong> matching entry/entries across Connecta.</p>' +
      '</div>' +
      '<button type="button" class="btn btn-secondary" data-action="clear-global-search">Clear Search</button>' +
      '</div>';

    if (dirHits.length) {
      html +=
        '<section class="search-section">' +
        '<h2 class="search-section-title">' + UI.icon('building') + ' Community Directory (' + dirHits.length + ')</h2>' +
        '<div class="card-grid">' + dirHits.map(renderDirectoryEntryCard).join('') + '</div>' +
        '</section>';
    }
    if (results.residents.length) {
      html +=
        '<section class="search-section">' +
        '<h2 class="search-section-title">' + UI.icon('users') + ' Residents (' + results.residents.length + ')</h2>' +
        '<div class="card-grid">' + results.residents.map(renderResidentCard).join('') + '</div>' +
        '</section>';
    }
    if (results.services.length) {
      html +=
        '<section class="search-section">' +
        '<h2 class="search-section-title">' + UI.icon('wrench') + ' Local Services (' + results.services.length + ')</h2>' +
        '<div class="card-grid">' + results.services.map(renderServiceCard).join('') + '</div>' +
        '</section>';
    }
    if (results.emergency.length) {
      html +=
        '<section class="search-section">' +
        '<h2 class="search-section-title">' + UI.icon('shield') + ' Emergency &amp; Civic (' + results.emergency.length + ')</h2>' +
        '<div class="card-grid">' + results.emergency.map(renderEmergencyCard).join('') + '</div>' +
        '</section>';
    }

    return html;
  }

  /* ======================== MODALS & FORMS ======================== */
  function openQuickAddChooser() {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to add records.', 'error');
      return;
    }
    var html =
      '<div class="chooser-grid">' +
      '<button type="button" class="chooser-card" data-choice="resident">' +
      '<span class="kpi-icon teal">' + UI.icon('users') + '</span>' +
      '<div><div class="chooser-title">Add Resident / Household</div><div class="chooser-desc">Register a family, owner, tenant, or committee member.</div></div>' +
      '</button>' +
      '<button type="button" class="chooser-card" data-choice="service">' +
      '<span class="kpi-icon blue">' + UI.icon('wrench') + '</span>' +
      '<div><div class="chooser-title">Add Local Service</div><div class="chooser-desc">Electrician, plumber, shop, water supplier, or transport.</div></div>' +
      '</button>' +
      '<button type="button" class="chooser-card" data-choice="emergency">' +
      '<span class="kpi-icon red">' + UI.icon('shield') + '</span>' +
      '<div><div class="chooser-title">Add Emergency / Civic Contact</div><div class="chooser-desc">Helpline, hospital, utility feeder, or panchayat office.</div></div>' +
      '</button>' +
      '<button type="button" class="chooser-card" data-choice="street">' +
      '<span class="kpi-icon terra">' + UI.icon('map') + '</span>' +
      '<div><div class="chooser-title">Add Street / Block</div><div class="chooser-desc">Create a new street or residential cluster in Senjerimalai.</div></div>' +
      '</button>' +
      '</div>';

    UI.openModal('Add to Connecta', html, function (body) {
      body.querySelectorAll('[data-choice]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var choice = btn.getAttribute('data-choice');
          UI.closeModal();
          if (choice === 'resident') openResidentForm(null);
          else if (choice === 'service') openServiceForm(null);
          else if (choice === 'emergency') openEmergencyForm(null);
          else if (choice === 'street') openStreetForm(null);
        });
      });
    });
  }

  function openResidentProfile(id) {
    var r = Store.getById('residents', id);
    if (!r) return;

    var html =
      '<div class="profile-hero">' +
      '<div class="avatar avatar-lg avatar-' + UI.avatarColor(r.name) + '">' + esc(UI.initials(r.name)) + '</div>' +
      '<div>' +
      '<h3 class="profile-name">' + esc(r.name) + '</h3>' +
      '<div class="profile-sub">Door ' + esc(r.doorNo) + ', ' + esc(r.street) + ', Senjerimalai</div>' +
      '<div class="badge-row">' +
      '<span class="badge ' + statusBadgeClass(r.status) + '">' + esc(r.status) + '</span>' +
      '<span class="badge ' + (isCommittee(r.role) ? 'badge-accent' : 'badge-primary') + '">' + esc(r.role) + '</span>' +
      '<span class="badge badge-neutral">' + esc(r.householdType) + '</span>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="profile-quick-actions">' +
      (r.email ? '<a class="btn btn-secondary btn-sm" href="mailto:' + esc(r.email) + '">' + UI.icon('mail') + ' Email</a>' : '') +
      '<span class="badge badge-neutral" style="padding:7px 12px;">' + UI.icon('lock') + ' Personal phone hidden &amp; calling disabled</span>' +
      '</div>' +

      '<div class="profile-grid">' +
      profileItem('Primary Phone', 'Hidden for privacy (no calling)') +
      profileItem('Alternate Phone', 'Hidden for privacy') +
      profileItem('Email', r.email || '—') +
      profileItem('Family Members', String(Number(r.familyCount) || 0)) +
      profileItem('Blood Group', r.bloodGroup || '—') +
      profileItem('Vehicle No.', r.vehicleNo || '—') +
      profileItem('Occupation / Skills', r.occupation || '—') +
      profileItem('Last Updated', UI.formatRelativeTime(r.updatedAt)) +
      (r.notes ? profileItem('Notes', r.notes, true) : '') +
      '</div>' +

      '<div class="form-footer">' +
      (canAdmin()
        ? '<button type="button" class="btn btn-danger-soft" id="prof-delete-btn">' + UI.icon('trash') + ' Delete</button>' +
          '<button type="button" class="btn btn-primary" id="prof-edit-btn">' + UI.icon('edit') + ' Edit Resident</button>'
        : '<button type="button" class="btn btn-secondary" id="prof-close-btn">Close</button>') +
      '</div>';

    UI.openModal('Resident Profile', html, function (body) {
      var copyBtn = body.querySelector('[data-prof-copy]');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          UI.copyText(copyBtn.getAttribute('data-prof-copy'), 'Phone number');
        });
      }
      var editBtn = body.querySelector('#prof-edit-btn');
      var delBtn = body.querySelector('#prof-delete-btn');
      var closeBtn = body.querySelector('#prof-close-btn');
      if (editBtn) {
        editBtn.addEventListener('click', function () {
          UI.closeModal();
          openResidentForm(r);
        });
      }
      if (delBtn) {
        delBtn.addEventListener('click', function () {
          UI.closeModal();
          confirmDeleteResident(r);
        });
      }
      if (closeBtn) closeBtn.addEventListener('click', UI.closeModal);
    });
  }

  function profileItem(label, value, full) {
    return (
      '<div class="profile-item' + (full ? ' full' : '') + '">' +
      '<div class="profile-item-label">' + esc(label) + '</div>' +
      '<div class="profile-item-value">' + esc(value) + '</div>' +
      '</div>'
    );
  }

  function fixedLocationBanner() {
    var loc = Store.getFixedLocation();
    return (
      '<div class="fixed-location-banner" role="note">' +
      '<span class="inline-lock-icon">' + UI.icon('lock') + '</span>' +
      '<span>Community Location: <strong>' + esc(loc.label) + '</strong> (' + esc(loc.state + ' · ' + loc.pincode) + ') — Fixed</span>' +
      '</div>'
    );
  }

  function openResidentForm(existing, defaultStreet) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to manage resident records.', 'error');
      return;
    }
    var r = existing || {
      name: '', doorNo: '', street: defaultStreet || (Store.getStreetNames()[0] || 'Temple Road'),
      householdType: 'Owner', status: 'Active', role: 'Resident',
      phone: '', altPhone: '', email: '', familyCount: 1,
      vehicleNo: '', bloodGroup: '', occupation: '', notes: ''
    };
    var streets = Store.getStreetNames();
    if (r.street && streets.indexOf(r.street) === -1) streets.unshift(r.street);

    var html =
      '<form id="resident-form" novalidate>' +
      fixedLocationBanner() +
      '<div id="res-dup-warning" class="form-alert" hidden></div>' +
      '<div class="form-grid form-grid-2">' +
      fieldInput('res-name', 'Full Name', r.name, 'text', true, 'e.g., Senthil Kumar R', 'full') +
      fieldInput('res-door', 'Door / House No.', r.doorNo, 'text', true, 'e.g., 12A') +
      fieldSelect('res-street', 'Street / Block', streets, r.street, true) +
      fieldSelect('res-type', 'Household Type', HOUSEHOLD_TYPES, r.householdType, true) +
      fieldSelect('res-status', 'Residency Status', STATUS_OPTIONS, r.status, true) +
      fieldSelect('res-role', 'Community Role', ALL_ROLES, r.role, false, 'full') +
      fieldInput('res-phone', 'Primary Phone', r.phone, 'tel', true, '10-digit mobile number') +
      fieldInput('res-alt-phone', 'Alternate Phone', r.altPhone, 'tel', false, 'Optional') +
      fieldInput('res-email', 'Email Address', r.email, 'email', false, 'Optional') +
      fieldInput('res-family', 'Family Members', r.familyCount, 'number', false, '0 to 30') +
      fieldInput('res-vehicle', 'Vehicle No.', r.vehicleNo, 'text', false, 'e.g., TN 37 AB 1234') +
      fieldSelect('res-blood', 'Blood Group', BLOOD_GROUPS, r.bloodGroup, false, '', function (v) { return v || 'Not specified'; }) +
      fieldInput('res-occupation', 'Occupation / Skills', r.occupation, 'text', false, 'e.g., Teacher, Electrician', 'full') +
      '<div class="form-field full">' +
      '<label class="form-label" for="res-notes">Notes</label>' +
      '<textarea id="res-notes" class="form-control" placeholder="Landmark, availability, or helpful community notes...">' + esc(r.notes) + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Resident') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit Resident' : 'Add Resident / Household', html, function (body) {
      var form = body.querySelector('#resident-form');
      var familyEl = form.querySelector('#res-family');
      familyEl.setAttribute('min', '0');
      familyEl.setAttribute('max', '30');

      var dupBox = form.querySelector('#res-dup-warning');
      function checkDup() {
        var dup = Store.findDuplicateResident(
          form.querySelector('#res-door').value,
          form.querySelector('#res-street').value,
          existing ? existing.id : null
        );
        if (dup) {
          dupBox.textContent = 'Note: Door ' + dup.doorNo + ' on ' + dup.street + ' is already listed under ' + dup.name + '.';
          dupBox.hidden = false;
        } else {
          dupBox.hidden = true;
        }
      }
      form.querySelector('#res-door').addEventListener('input', checkDup);
      form.querySelector('#res-street').addEventListener('change', checkDup);
      checkDup();

      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);

        var name = form.querySelector('#res-name').value.trim();
        var doorNo = form.querySelector('#res-door').value.trim();
        var street = form.querySelector('#res-street').value;
        var phone = form.querySelector('#res-phone').value.trim();
        var altPhone = form.querySelector('#res-alt-phone').value.trim();
        var email = form.querySelector('#res-email').value.trim();
        var familyVal = form.querySelector('#res-family').value;
        var familyCount = familyVal === '' ? 0 : parseInt(familyVal, 10);

        var valid = true;
        if (!name) { setError(form, 'res-name', 'Full name is required.'); valid = false; }
        if (!doorNo) { setError(form, 'res-door', 'Door number is required.'); valid = false; }
        var phoneErr = UI.validatePhone(phone, true);
        if (phoneErr) { setError(form, 'res-phone', phoneErr); valid = false; }
        var altErr = UI.validatePhone(altPhone, false);
        if (altErr) { setError(form, 'res-alt-phone', altErr); valid = false; }
        var emailErr = UI.validateEmail(email);
        if (emailErr) { setError(form, 'res-email', emailErr); valid = false; }
        if (isNaN(familyCount) || familyCount < 0 || familyCount > 30) {
          setError(form, 'res-family', 'Enter a count between 0 and 30.');
          valid = false;
        }
        if (!valid) return;

        var payload = {
          name: name,
          doorNo: doorNo,
          street: street,
          householdType: form.querySelector('#res-type').value,
          status: form.querySelector('#res-status').value,
          role: form.querySelector('#res-role').value,
          phone: phone,
          altPhone: altPhone,
          email: email,
          familyCount: familyCount,
          vehicleNo: form.querySelector('#res-vehicle').value.trim(),
          bloodGroup: form.querySelector('#res-blood').value,
          occupation: form.querySelector('#res-occupation').value.trim(),
          notes: form.querySelector('#res-notes').value.trim()
        };

        if (existing) {
          Store.update('residents', existing.id, payload);
          UI.showToast('Updated ' + name, 'success');
        } else {
          Store.add('residents', payload);
          UI.showToast('Added ' + name + ' to directory', 'success');
        }
        UI.closeModal();
      });
    });
  }

  function openServiceForm(existing) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to manage service providers.', 'error');
      return;
    }
    var s = existing || {
      name: '', contactPerson: '', category: 'Electrician',
      phone: '', street: Store.getStreetNames()[0] || 'Sulur Main Road',
      availability: 'Daily', hours: '', notes: ''
    };
    var cats = Store.getServiceCategories();
    var streets = Store.getStreetNames();

    var html =
      '<form id="service-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldInput('srv-name', 'Service / Business Name', s.name, 'text', true, 'e.g., Sri Murugan Electricals', 'full') +
      fieldInput('srv-person', 'Contact Person', s.contactPerson, 'text', false, 'e.g., Arulmani S') +
      fieldSelect('srv-category', 'Category', cats, s.category, true) +
      fieldInput('srv-phone', 'Phone Number', s.phone, 'tel', true, 'Mobile or landline') +
      fieldSelect('srv-street', 'Street / Area', streets, s.street, true) +
      fieldSelect('srv-availability', 'Availability', AVAILABILITY_OPTIONS, s.availability, true) +
      fieldInput('srv-hours', 'Working Hours', s.hours, 'text', false, 'e.g., 8:00 AM – 8:00 PM') +
      '<div class="form-field full">' +
      '<label class="form-label" for="srv-notes">Notes</label>' +
      '<textarea id="srv-notes" class="form-control" placeholder="Services offered, delivery details...">' + esc(s.notes) + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Service') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit Local Service' : 'Add Local Service', html, function (body) {
      var form = body.querySelector('#service-form');
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var name = form.querySelector('#srv-name').value.trim();
        var phone = form.querySelector('#srv-phone').value.trim();
        var valid = true;
        if (!name) { setError(form, 'srv-name', 'Service name is required.'); valid = false; }
        var pErr = UI.validatePhone(phone, true);
        if (pErr) { setError(form, 'srv-phone', pErr); valid = false; }
        if (!valid) return;

        var payload = {
          name: name,
          contactPerson: form.querySelector('#srv-person').value.trim(),
          category: form.querySelector('#srv-category').value,
          phone: phone,
          street: form.querySelector('#srv-street').value,
          availability: form.querySelector('#srv-availability').value,
          hours: form.querySelector('#srv-hours').value.trim(),
          notes: form.querySelector('#srv-notes').value.trim()
        };
        if (existing) {
          Store.update('services', existing.id, payload);
          UI.showToast('Updated ' + name, 'success');
        } else {
          Store.add('services', payload);
          UI.showToast('Added ' + name, 'success');
        }
        UI.closeModal();
      });
    });
  }

  function openEmergencyForm(existing) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to manage civic contacts.', 'error');
      return;
    }
    var e = existing || {
      name: '', category: 'Civic', number: '', priority: 'Normal',
      availability: '24×7', address: '', notes: ''
    };
    var cats = Store.getEmergencyCategories();

    var html =
      '<form id="emergency-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldInput('emg-name', 'Service / Office Name', e.name, 'text', true, 'e.g., Sulur Primary Health Centre', 'full') +
      fieldInput('emg-number', 'Phone / Shortcode', e.number, 'tel', true, 'e.g., 108 or 0422-...') +
      fieldSelect('emg-category', 'Category', cats, e.category, true) +
      fieldSelect('emg-priority', 'Priority', PRIORITY_OPTIONS, e.priority, true) +
      fieldInput('emg-availability', 'Availability', e.availability, 'text', false, 'e.g., 24×7') +
      fieldInput('emg-address', 'Location / Address', e.address, 'text', false, 'Optional landmark or road', 'full') +
      '<div class="form-field full">' +
      '<label class="form-label" for="emg-notes">Notes</label>' +
      '<textarea id="emg-notes" class="form-control" placeholder="Helpful instructions when calling...">' + esc(e.notes) + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Contact') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit Emergency / Civic Contact' : 'Add Emergency / Civic Contact', html, function (body) {
      var form = body.querySelector('#emergency-form');
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var name = form.querySelector('#emg-name').value.trim();
        var number = form.querySelector('#emg-number').value.trim();
        var valid = true;
        if (!name) { setError(form, 'emg-name', 'Contact name is required.'); valid = false; }
        var pErr = UI.validatePhone(number, true);
        if (pErr) { setError(form, 'emg-number', pErr); valid = false; }
        if (!valid) return;

        var payload = {
          name: name,
          number: number,
          category: form.querySelector('#emg-category').value,
          priority: form.querySelector('#emg-priority').value,
          availability: form.querySelector('#emg-availability').value.trim() || '24×7',
          address: form.querySelector('#emg-address').value.trim(),
          notes: form.querySelector('#emg-notes').value.trim()
        };
        if (existing) {
          Store.update('emergency', existing.id, payload);
          UI.showToast('Updated ' + name, 'success');
        } else {
          Store.add('emergency', payload);
          UI.showToast('Added ' + name, 'success');
        }
        UI.closeModal();
      });
    });
  }

  function openStreetForm(existing) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to manage streets.', 'error');
      return;
    }
    var s = existing || { name: '', code: '', zone: '', description: '' };
    var html =
      '<form id="street-form" novalidate>' +
      '<div class="form-grid form-grid-2">' +
      fieldInput('str-name', 'Street / Block Name', s.name, 'text', true, 'e.g., Jasmine Gardens', 'full') +
      fieldInput('str-code', 'Short Code', s.code, 'text', false, 'e.g., JG') +
      fieldInput('str-zone', 'Zone / Side', s.zone, 'text', false, 'e.g., East Side') +
      '<div class="form-field full">' +
      '<label class="form-label" for="str-desc">Description</label>' +
      '<textarea id="str-desc" class="form-control" placeholder="Landmark or residential details...">' + esc(s.description) + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Street') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit Street / Block' : 'Add Street / Block', html, function (body) {
      var form = body.querySelector('#street-form');
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var name = form.querySelector('#str-name').value.trim();
        if (!name) {
          setError(form, 'str-name', 'Street name is required.');
          return;
        }
        var duplicate = Store.getAll('streets').find(function (item) {
          return item.name.toLowerCase() === name.toLowerCase() && (!existing || item.id !== existing.id);
        });
        if (duplicate) {
          setError(form, 'str-name', 'A street with this name already exists.');
          return;
        }
        var code = form.querySelector('#str-code').value.trim().toUpperCase() || name.slice(0, 2).toUpperCase();
        var payload = {
          name: name,
          code: code.slice(0, 3),
          zone: form.querySelector('#str-zone').value.trim() || 'Residential',
          description: form.querySelector('#str-desc').value.trim()
        };
        if (existing) {
          Store.update('streets', existing.id, payload);
          UI.showToast('Updated street ' + name, 'success');
        } else {
          Store.add('streets', payload);
          UI.showToast('Added street ' + name, 'success');
        }
        UI.closeModal();
      });
    });
  }

  function confirmDeleteResident(r) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to delete resident records.', 'error');
      return;
    }
    UI.confirmDialog({
      title: 'Delete Resident Record',
      message: 'Remove "' + r.name + '" (Door ' + r.doorNo + ', ' + r.street + ') from the community directory? This cannot be undone.',
      confirmLabel: 'Delete Resident',
      onConfirm: function () {
        Store.remove('residents', r.id);
        UI.showToast('Removed ' + r.name, 'info');
      }
    });
  }

  function fieldInput(id, label, value, type, required, placeholder, extraClass) {
    return (
      '<div class="form-field' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<label class="form-label" for="' + id + '">' + esc(label) + (required ? ' <span class="req">*</span>' : '') + '</label>' +
      '<input id="' + id + '" type="' + (type || 'text') + '" class="form-control" value="' + esc(value) + '" placeholder="' + esc(placeholder || '') + '"' + (required ? ' required' : '') + '>' +
      '<span class="form-error" data-error-for="' + id + '" hidden></span>' +
      '</div>'
    );
  }

  function fieldSelect(id, label, options, selected, required, extraClass, labelFn) {
    var optsHtml = options.map(function (val) {
      var text = typeof labelFn === 'function' ? labelFn(val) : val;
      return '<option value="' + esc(val) + '"' + (val === selected ? ' selected' : '') + '>' + esc(text) + '</option>';
    }).join('');
    return (
      '<div class="form-field' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<label class="form-label" for="' + id + '">' + esc(label) + (required ? ' <span class="req">*</span>' : '') + '</label>' +
      '<select id="' + id + '" class="form-control">' + optsHtml + '</select>' +
      '<span class="form-error" data-error-for="' + id + '" hidden></span>' +
      '</div>'
    );
  }

  function clearErrors(form) {
    form.querySelectorAll('.form-error').forEach(function (el) {
      el.hidden = true;
      el.textContent = '';
    });
    form.querySelectorAll('.form-control.invalid').forEach(function (el) {
      el.classList.remove('invalid');
    });
  }

  function setError(form, id, message) {
    var input = form.querySelector('#' + id);
    var err = form.querySelector('[data-error-for="' + id + '"]');
    if (input) input.classList.add('invalid');
    if (err) {
      err.textContent = message;
      err.hidden = false;
    }
  }

  /* ======================== AUTH SCREEN & ACCOUNT MODAL ======================== */
  function renderAuthScreen(mode) {
    var isRegister = mode === 'register';
    var loc = Store.getFixedLocation();
    var demoHints = Auth ? Auth.getDemoAccountHints() : [];

    var demoItemsHtml = demoHints.map(function (d) {
      return (
        '<div class="demo-cred-item">' +
        '<div class="demo-cred-meta"><strong>' + esc(d.roleLabel) + '</strong><br><span>' + esc(d.email) + '</span> · <code>' + esc(d.demoPass) + '</code></div>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-fill-demo="' + esc(d.email) + '" data-fill-pass="' + esc(d.demoPass) + '">Fill</button>' +
        '</div>'
      );
    }).join('');

    var formHtml = isRegister
      ? '<form id="auth-register-form" class="stack" style="gap:14px;" novalidate>' +
        '<div><h2 class="auth-title">Create Resident Account</h2><p class="auth-sub">Self-registration creates a Resident account. Admins assign Owner / Coordinator or Admin roles.</p></div>' +
        '<div id="auth-form-error" class="auth-error" hidden></div>' +
        '<div class="form-field"><label class="form-label" for="reg-name">Full Name <span class="req">*</span></label><input id="reg-name" type="text" class="form-control" autocomplete="name" placeholder="Enter your full name" required></div>' +
        '<div class="form-field"><label class="form-label" for="reg-email">Email Address <span class="req">*</span></label><input id="reg-email" type="email" class="form-control" autocomplete="email" placeholder="you@example.com" required></div>' +
        '<div class="form-field"><label class="form-label" for="reg-unit">Flat / House Reference (Optional)</label><input id="reg-unit" type="text" class="form-control" placeholder="e.g., B1-102 or Rental H-1"></div>' +
        '<div class="form-field"><label class="form-label" for="reg-password">Password <span class="req">*</span></label>' +
        '<div class="password-wrap"><input id="reg-password" type="password" class="form-control" autocomplete="new-password" placeholder="Min 8 chars (letters + numbers)" required>' +
        '<button type="button" class="password-toggle" data-toggle-pw="reg-password" aria-label="Show or hide password">' + UI.icon('eye') + '</button></div>' +
        '<div class="strength-row"><div class="strength-bar"><div class="strength-fill" id="reg-strength-fill"></div></div><span class="strength-label" id="reg-strength-label">Min 8 chars</span></div></div>' +
        '<div class="form-field"><label class="form-label" for="reg-confirm">Confirm Password <span class="req">*</span></label>' +
        '<div class="password-wrap"><input id="reg-confirm" type="password" class="form-control" autocomplete="new-password" placeholder="Re-enter password" required>' +
        '<button type="button" class="password-toggle" data-toggle-pw="reg-confirm" aria-label="Show or hide confirm password">' + UI.icon('eye') + '</button></div></div>' +
        '<button type="submit" class="btn btn-primary" style="width:100%;">Create Account</button>' +
        '</form>'
      : '<form id="auth-login-form" class="stack" style="gap:14px;" novalidate>' +
        '<div><h2 class="auth-title">Sign In to Connecta</h2><p class="auth-sub">Access your community directory, services, and residential portal.</p></div>' +
        '<div id="auth-form-error" class="auth-error" hidden></div>' +
        '<div class="form-field"><label class="form-label" for="login-email">Email Address <span class="req">*</span></label><input id="login-email" type="email" class="form-control" autocomplete="email" placeholder="you@example.com" required></div>' +
        '<div class="form-field"><label class="form-label" for="login-password">Password <span class="req">*</span></label>' +
        '<div class="password-wrap"><input id="login-password" type="password" class="form-control" autocomplete="current-password" placeholder="Enter your password" required>' +
        '<button type="button" class="password-toggle" data-toggle-pw="login-password" aria-label="Show or hide password">' + UI.icon('eye') + '</button></div></div>' +
        '<div class="remember-row"><label class="remember-check"><input type="checkbox" id="login-remember" checked> Keep me signed in on this device</label></div>' +
        '<button type="submit" class="btn btn-primary" style="width:100%;">Sign In</button>' +
        '<details class="demo-creds-box"><summary class="demo-creds-summary">Demo Test Accounts (Resident, Coordinator, Admin)</summary><div class="demo-cred-list">' + demoItemsHtml + '</div></details>' +
        '</form>';

    return (
      '<div class="auth-shell">' +
      '<div class="auth-brand-panel">' +
      '<div>' +
      '<div class="auth-brand-head">' +
      '<div class="brand-mark" aria-hidden="true">' + UI.icon('home') + '</div>' +
      '<div class="brand-text"><span class="brand-name">Connecta</span><span class="brand-sub">Local Community Portal</span></div>' +
      '</div>' +
      '<h1 class="auth-headline">Connected living for Senjerimalai residents.</h1>' +
      '<p class="auth-lead">Secure role-based access for residents, apartment owners/coordinators, and community administrators.</p>' +
      '<ul class="auth-feature-list">' +
      '<li><span class="auth-feature-dot"></span>Role-based directory &amp; residential access</li>' +
      '<li><span class="auth-feature-dot"></span>Salted password hashing &amp; login attempt lockout</li>' +
      '<li><span class="auth-feature-dot"></span>Verified services, civic &amp; emergency access</li>' +
      '</ul>' +
      '</div>' +
      '<div class="auth-loc-chip">' + UI.icon('lock') + ' <span>Fixed Community: <strong>' + esc(loc.label) + '</strong> (' + esc(loc.pincode) + ')</span></div>' +
      '</div>' +
      '<div class="auth-form-panel">' +
      '<div class="auth-tabs" role="tablist" aria-label="Authentication mode">' +
      '<button type="button" class="auth-tab' + (!isRegister ? ' active' : '') + '" role="tab" aria-selected="' + (!isRegister) + '" data-auth-tab="login">Sign In</button>' +
      '<button type="button" class="auth-tab' + (isRegister ? ' active' : '') + '" role="tab" aria-selected="' + (isRegister) + '" data-auth-tab="register">Register</button>' +
      '</div>' +
      fixedLocationBanner() +
      formHtml +
      '<p class="auth-security-note">Passwords are stored as salted cryptographic hashes inside this browser for local demonstration. Shared server-side authentication will be connected in Prompt 25.</p>' +
      '</div>' +
      '</div>'
    );
  }

  function openAccountModal() {
    var user = Auth ? Auth.getCurrentUser() : null;
    if (!user) return;
    var roleMeta = Auth.getRoleMeta(user.role);

    var html =
      '<div class="profile-hero">' +
      '<div class="avatar avatar-lg avatar-' + UI.avatarColor(user.name) + '">' + esc(UI.initials(user.name)) + '</div>' +
      '<div>' +
      '<h3 class="profile-name">' + esc(user.name) + '</h3>' +
      '<div class="profile-sub">' + esc(user.email) + '</div>' +
      '<div class="badge-row">' +
      '<span class="badge ' + esc(roleMeta.badgeClass) + '">' + esc(roleMeta.label) + '</span>' +
      '<span class="badge badge-neutral">' + esc(user.locationLabel) + '</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<form id="change-pw-form" novalidate>' +
      '<div id="cpw-error" class="auth-error" style="margin-bottom:12px;" hidden></div>' +
      '<div class="form-grid">' +
      fieldInput('cpw-current', 'Current Password', '', 'password', true, 'Enter current password') +
      fieldInput('cpw-new', 'New Password', '', 'password', true, 'Min 8 characters') +
      fieldInput('cpw-confirm', 'Confirm New Password', '', 'password', true, 'Re-enter new password') +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-danger-soft" id="acct-logout-btn">' + UI.icon('logout') + ' Sign Out</button>' +
      '<button type="submit" class="btn btn-primary">Update Password</button>' +
      '</div>' +
      '</form>';

    UI.openModal('Account & Security', html, function (body) {
      body.querySelector('#acct-logout-btn').addEventListener('click', function () {
        UI.closeModal();
        Auth.logout();
        UI.showToast('Signed out of Connecta', 'info');
      });
      var form = body.querySelector('#change-pw-form');
      var errEl = body.querySelector('#cpw-error');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        errEl.hidden = true;
        Auth.changePassword(
          form.querySelector('#cpw-current').value,
          form.querySelector('#cpw-new').value,
          form.querySelector('#cpw-confirm').value
        ).then(function (res) {
          if (!res.ok) {
            errEl.textContent = res.error;
            errEl.hidden = false;
            return;
          }
          UI.closeModal();
          UI.showToast('Password updated successfully', 'success');
        });
      });
    });
  }

  /* ======================== APARTMENTS & FLATS ======================== */
  function renderApartments(activeBuildingId) {
    var summary = Store.getApartmentSummary();
    var allFlats = Store.getFlats('all');
    var selected = activeBuildingId || 'all';
    var buildings = summary.buildings.filter(function (b) {
      return selected === 'all' || b.id === selected;
    });

    var pillsHtml =
      '<button type="button" class="filter-pill ' + (selected === 'all' ? 'active' : '') + '" data-action="apt-filter" data-building="all">All Buildings (' + summary.totalFlats + ')</button>' +
      summary.buildings.map(function (b) {
        return (
          '<button type="button" class="filter-pill ' + (selected === b.id ? 'active' : '') + '" data-action="apt-filter" data-building="' + esc(b.id) + '">' +
          esc(b.name) + ' (' + b.totalFlats + ')' +
          '</button>'
        );
      }).join('');

    var buildingSections = buildings.map(function (b) {
      var bFlats = allFlats.filter(function (f) { return f.buildingId === b.id; });
      var floors = [];
      bFlats.forEach(function (f) {
        if (floors.indexOf(f.floor) === -1) floors.push(f.floor);
      });
      floors.sort(function (x, y) { return x - y; });

      var floorsHtml = floors.map(function (floorNo) {
        var floorFlats = bFlats
          .filter(function (f) { return f.floor === floorNo; })
          .sort(function (a, c) { return Number(a.flatNumber) - Number(c.flatNumber); });

        var tiles = floorFlats.map(function (f) {
          var statusCls = f.status === 'Sold' ? 'status-sold' : f.status === 'Unsold' ? 'status-unsold' : '';
          var badgeCls = f.status === 'Sold' ? 'badge-primary' : f.status === 'Unsold' ? 'badge-neutral' : 'badge-info';
          var label = f.status === 'Unassigned' ? 'Flat' : f.status;
          var ownerText = f.ownerName
            ? f.ownerName
            : f.status === 'Sold'
              ? 'Owner details pending'
              : f.status === 'Unsold'
                ? 'Available / Unsold'
                : 'Status not configured';
          return (
            '<button type="button" class="flat-tile ' + statusCls + '" data-action="view-flat" data-id="' + esc(f.id) + '">' +
            '<div class="flat-tile-top">' +
            '<span class="flat-code">' + esc(f.unitCode) + '</span>' +
            '<span class="badge ' + badgeCls + '">' + esc(label) + '</span>' +
            '</div>' +
            '<div class="flat-meta">' + esc(f.buildingName) + ' · Flat ' + esc(f.flatNumber) + '</div>' +
            '<div class="flat-owner">' + esc(ownerText) + '</div>' +
            '</button>'
          );
        }).join('');

        return (
          '<div class="floor-group">' +
          '<div class="floor-label">Floor ' + floorNo + ' (' + floorFlats.length + ' flats)</div>' +
          '<div class="flat-grid">' + tiles + '</div>' +
          '</div>'
        );
      }).join('');

      return (
        '<section class="building-card" aria-label="' + esc(b.name) + '">' +
        '<div class="building-head">' +
        '<div class="building-title-wrap">' +
        '<div class="building-code-badge">' + esc(b.code) + '</div>' +
        '<div>' +
        '<h2 class="building-name">' + esc(b.name) + '</h2>' +
        '<div class="building-sub">' + esc(b.description || (b.totalFlats + ' residential flats')) + '</div>' +
        '</div>' +
        '</div>' +
        '<div class="badge-row">' +
        '<span class="badge badge-info">' + b.totalFlats + ' Flats</span>' +
        (b.soldCount || b.unsoldCount
          ? '<span class="badge badge-primary">' + b.soldCount + ' Sold</span>' +
            '<span class="badge badge-neutral">' + b.unsoldCount + ' Unsold</span>'
          : '<span class="badge badge-neutral">Pending Setup</span>') +
        '</div>' +
        '</div>' +
        floorsHtml +
        '</section>'
      );
    }).join('');

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Apartment Structure</h1>' +
      '<p class="page-subtitle">3 residential buildings with 10 flats each — all 30 flats displayed with individual building and flat numbers.</p>' +
      '</div>' +
      '</div>' +

      '<section class="kpi-grid" aria-label="Apartment overview">' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Apartment Buildings</span><span class="kpi-icon navy">' + UI.icon('building') + '</span></div><div class="kpi-value">' + summary.buildingCount + '</div><div class="kpi-meta">Buildings 1, 2 &amp; 3</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Total Flats</span><span class="kpi-icon sky">' + UI.icon('grid') + '</span></div><div class="kpi-value">' + summary.totalFlats + '</div><div class="kpi-meta">10 flats per building</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Total Sold Flats</span><span class="kpi-icon blue">' + UI.icon('home') + '</span></div><div class="kpi-value">' + summary.totalSold + '</div><div class="kpi-meta">' + summary.totalUnsold + ' unsold' + (summary.totalUnassigned ? ' · ' + summary.totalUnassigned + ' unassigned' : ' · all 30 configured') + '</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Fixed Location</span><span class="kpi-icon navy">' + UI.icon('lock') + '</span></div><div class="kpi-value" style="font-size:1.1rem;">Senjerimalai</div><div class="kpi-meta">Coimbatore · 641665</div></div>' +
      '</section>' +

      '<div class="pill-row" role="group" aria-label="Filter by apartment building">' + pillsHtml + '</div>' +
      '<div class="building-stack">' + buildingSections + '</div>'
    );
  }

  function openFlatModal(flatId) {
    var f = Store.getFlatById(flatId);
    if (!f) return;
    var loc = Store.getFixedLocation();
    var ownerLabel = f.ownerName
      ? f.ownerName
      : f.status === 'Sold'
        ? 'Pending administrator entry'
        : '—';
    var html =
      '<div class="profile-grid">' +
      profileItem('Unit Code', f.unitCode) +
      profileItem('Building', f.buildingName + ' (Building ' + f.buildingNumber + ')') +
      profileItem('Floor', 'Floor ' + f.floor) +
      profileItem('Flat Number', 'Flat ' + f.flatNumber) +
      profileItem('Status', f.status) +
      profileItem('Location', loc.label) +
      profileItem('Owner Name', ownerLabel, true) +
      (f.occupancyStatus ? profileItem('Occupancy', f.occupancyStatus) : '') +
      (f.familyMembers ? profileItem('Family Members', String(f.familyMembers)) : '') +
      (f.ownerEmail ? profileItem('Email', f.ownerEmail, true) : '') +
      (f.ownerNotes ? profileItem('Notes', f.ownerNotes, true) : '') +
      '</div>' +
      '<p style="margin:12px 0 0;font-size:0.72rem;color:var(--text-muted);">Privacy notice: Owner personal phone numbers are never displayed or callable in resident views.</p>' +
      '<div class="form-footer">' +
      (canAdmin()
        ? '<button type="button" class="btn btn-primary" id="flat-edit-btn">' + UI.icon('edit') + ' Manage Owner Details</button>'
        : '') +
      '<button type="button" class="btn btn-secondary" id="flat-close-btn">Close</button>' +
      '</div>';

    UI.openModal('Flat ' + f.unitCode + ' Details', html, function (body) {
      var editBtn = body.querySelector('#flat-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', function () {
          UI.closeModal();
          openFlatEditForm(f.id);
        });
      }
      body.querySelector('#flat-close-btn').addEventListener('click', UI.closeModal);
    });
  }

  function openFlatEditForm(flatId) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to edit flat details.', 'error');
      return;
    }
    var f = Store.getFlatById(flatId);
    if (!f) return;

    var statusOpts = ['Sold', 'Unsold', 'Unassigned'];
    var occOpts = ['', 'Owner Occupied', 'Vacant', 'Rented Out'];

    var html =
      '<form id="flat-edit-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldSelect('flat-status', 'Flat Status', statusOpts, f.status, true) +
      fieldSelect('flat-occupancy', 'Occupancy', occOpts, f.occupancyStatus || '', false, '', function (v) { return v || 'Not specified'; }) +
      fieldInput('flat-owner', 'Actual Owner Name', f.ownerName || '', 'text', false, 'Enter real owner name (leave blank if pending)', 'full') +
      fieldInput('flat-members', 'Family Members', f.familyMembers || 0, 'number', false, '0 to 20') +
      fieldInput('flat-email', 'Owner Email (Optional)', f.ownerEmail || '', 'email', false, 'Optional') +
      fieldInput('flat-private-phone', 'Private Admin Contact (Never shown publicly)', f.ownerContactPrivate || '', 'tel', false, 'Stored privately for admin only', 'full') +
      '<div class="form-field full">' +
      '<label class="form-label" for="flat-notes">Notes</label>' +
      '<textarea id="flat-notes" class="form-control" placeholder="Ownership or handover notes...">' + esc(f.ownerNotes || '') + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      (f.ownerName || f.ownerEmail || f.ownerContactPrivate || f.ownerNotes
        ? '<button type="button" class="btn btn-danger-soft" id="flat-clear-btn">' + UI.icon('trash') + ' Clear Owner Details</button>'
        : '') +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">Save Flat Details</button>' +
      '</div>' +
      '</form>';

    UI.openModal('Manage Flat ' + f.unitCode + ' (' + f.buildingName + ')', html, function (body) {
      var form = body.querySelector('#flat-edit-form');
      form.querySelector('#flat-members').setAttribute('min', '0');
      form.querySelector('#flat-members').setAttribute('max', '20');
      var clearBtn = body.querySelector('#flat-clear-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          UI.closeModal();
          UI.confirmDialog({
            title: 'Clear Owner Record',
            message: 'Remove the stored owner details for ' + f.unitCode + '? The flat status will stay unchanged.',
            confirmLabel: 'Clear Details',
            onConfirm: function () {
              Store.updateFlat(f.id, {
                ownerName: '', occupancyStatus: '', familyMembers: 0,
                ownerEmail: '', ownerContactPrivate: '', ownerNotes: ''
              });
              UI.showToast('Cleared owner record for ' + f.unitCode, 'info');
            }
          });
        });
      }
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var email = form.querySelector('#flat-email').value.trim();
        var privatePhone = form.querySelector('#flat-private-phone').value.trim();
        var membersVal = form.querySelector('#flat-members').value;
        var members = membersVal === '' ? 0 : parseInt(membersVal, 10);

        var valid = true;
        var eErr = UI.validateEmail(email);
        if (eErr) { setError(form, 'flat-email', eErr); valid = false; }
        var pErr = UI.validatePhone(privatePhone, false);
        if (pErr) { setError(form, 'flat-private-phone', pErr); valid = false; }
        if (isNaN(members) || members < 0 || members > 20) {
          setError(form, 'flat-members', 'Enter a number between 0 and 20.');
          valid = false;
        }
        if (!valid) return;

        var status = form.querySelector('#flat-status').value;
        Store.updateFlat(f.id, {
          status: status,
          occupancyStatus: status === 'Sold' ? form.querySelector('#flat-occupancy').value : '',
          ownerName: form.querySelector('#flat-owner').value.trim(),
          familyMembers: status === 'Sold' ? members : 0,
          ownerEmail: email,
          ownerContactPrivate: privatePhone,
          ownerNotes: form.querySelector('#flat-notes').value.trim()
        });
        UI.closeModal();
        UI.showToast('Updated ' + f.unitCode, 'success');
      });
    });
  }

  /* ======================== RENTAL BUILDING (Prompt 9) ======================== */
  function renderRentals() {
    var summary = Store.getRentalSummary();
    var houses = Store.getRentalHouses();

    var houseTiles = houses.map(function (h) {
      var occupied = h.status === 'Occupied';
      var statusCls = occupied ? 'status-sold' : 'status-unsold';
      var badgeCls = occupied ? 'badge-primary' : 'badge-neutral';
      var occupantText = h.familyName
        ? h.familyName
        : occupied
          ? 'Family details pending'
          : 'Available / Vacant';
      return (
        '<button type="button" class="flat-tile ' + statusCls + '" data-action="view-rental" data-id="' + esc(h.id) + '">' +
        '<div class="flat-tile-top">' +
        '<span class="flat-code">' + esc(h.houseCode) + '</span>' +
        '<span class="badge ' + badgeCls + '">' + esc(h.status) + '</span>' +
        '</div>' +
        '<div class="flat-meta">' + esc(h.buildingName) + ' · House ' + esc(h.houseNumber) + '</div>' +
        '<div class="flat-owner">' + esc(occupantText) + '</div>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Rental Building</h1>' +
      '<p class="page-subtitle">Separate rental residential block with 6 houses — 3 occupied and 3 vacant.</p>' +
      '</div>' +
      '</div>' +

      '<section class="kpi-grid" aria-label="Rental building summary">' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Total Rental Houses</span><span class="kpi-icon navy">' + UI.icon('home') + '</span></div><div class="kpi-value">' + summary.totalHouses + '</div><div class="kpi-meta">Houses 1 to 6</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Occupied Houses</span><span class="kpi-icon sky">' + UI.icon('users') + '</span></div><div class="kpi-value">' + summary.occupiedCount + '</div><div class="kpi-meta">' + summary.familiesEntered + ' family record(s) entered</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Vacant Houses</span><span class="kpi-icon blue">' + UI.icon('key') + '</span></div><div class="kpi-value">' + summary.vacantCount + '</div><div class="kpi-meta">Available for rental</div></div>' +
      '<div class="kpi-card" style="cursor:default;"><div class="kpi-top"><span class="kpi-label">Fixed Location</span><span class="kpi-icon navy">' + UI.icon('lock') + '</span></div><div class="kpi-value" style="font-size:1.1rem;">Senjerimalai</div><div class="kpi-meta">Coimbatore · 641665</div></div>' +
      '</section>' +

      '<section class="building-card" aria-label="Rental Building Houses">' +
      '<div class="building-head">' +
      '<div class="building-title-wrap">' +
      '<div class="building-code-badge">' + esc(summary.building.code) + '</div>' +
      '<div>' +
      '<h2 class="building-name">' + esc(summary.building.name) + '</h2>' +
      '<div class="building-sub">' + esc(summary.building.description) + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge badge-info">' + summary.totalHouses + ' Houses</span>' +
      '<span class="badge badge-primary">' + summary.occupiedCount + ' Occupied</span>' +
      '<span class="badge badge-neutral">' + summary.vacantCount + ' Vacant</span>' +
      '</div>' +
      '</div>' +
      '<div class="floor-group">' +
      '<div class="floor-label">Rental Houses (RB-H1 to RB-H6)</div>' +
      '<div class="rental-grid">' + houseTiles + '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function openRentalHouseModal(id) {
    var h = Store.getRentalHouseById(id);
    if (!h) return;
    var loc = Store.getFixedLocation();
    var familyLabel = h.familyName
      ? h.familyName
      : h.status === 'Occupied'
        ? 'Pending administrator entry'
        : '—';

    var html =
      '<div class="profile-grid">' +
      profileItem('House Code', h.houseCode) +
      profileItem('Building', h.buildingName) +
      profileItem('House Number', 'House ' + h.houseNumber) +
      profileItem('Status', h.status) +
      profileItem('Location', loc.label, true) +
      profileItem('Rented Family Name', familyLabel, true) +
      (h.familyMembers ? profileItem('Family Members', String(h.familyMembers)) : '') +
      (h.moveInDate ? profileItem('Move-in Date', h.moveInDate) : '') +
      (h.email ? profileItem('Email', h.email, true) : '') +
      (h.notes ? profileItem('Notes', h.notes, true) : '') +
      '</div>' +
      '<p style="margin:12px 0 0;font-size:0.72rem;color:var(--text-muted);">Privacy notice: Rental resident personal phone numbers are never displayed or callable in resident views.</p>' +
      '<div class="form-footer">' +
      (canAdmin()
        ? '<button type="button" class="btn btn-primary" id="rental-edit-btn">' + UI.icon('edit') + ' Manage Family Record</button>'
        : '') +
      '<button type="button" class="btn btn-secondary" id="rental-close-btn">Close</button>' +
      '</div>';

    UI.openModal(h.buildingName + ' · ' + h.houseCode, html, function (body) {
      var editBtn = body.querySelector('#rental-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', function () {
          UI.closeModal();
          openRentalHouseEditForm(h.id);
        });
      }
      body.querySelector('#rental-close-btn').addEventListener('click', UI.closeModal);
    });
  }

  function openRentalHouseEditForm(id) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to edit rental records.', 'error');
      return;
    }
    var h = Store.getRentalHouseById(id);
    if (!h) return;

    var html =
      '<form id="rental-edit-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldSelect('rnt-status', 'Occupancy Status', ['Occupied', 'Vacant'], h.status, true) +
      fieldInput('rnt-movein', 'Move-in Date (Optional)', h.moveInDate || '', 'date', false, '') +
      fieldInput('rnt-family', 'Rented Family / Primary Name', h.familyName || '', 'text', false, 'Enter real family name (blank if pending)', 'full') +
      fieldInput('rnt-members', 'Family Members', h.familyMembers || 0, 'number', false, '0 to 20') +
      fieldInput('rnt-email', 'Email (Optional)', h.email || '', 'email', false, 'Optional') +
      fieldInput('rnt-private-phone', 'Private Admin Contact (Never shown publicly)', h.contactPrivate || '', 'tel', false, 'Stored privately for admin only', 'full') +
      '<div class="form-field full">' +
      '<label class="form-label" for="rnt-notes">Notes</label>' +
      '<textarea id="rnt-notes" class="form-control" placeholder="Lease or family notes...">' + esc(h.notes || '') + '</textarea>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      (h.familyName || h.email || h.contactPrivate || h.notes
        ? '<button type="button" class="btn btn-danger-soft" id="rnt-clear-btn">' + UI.icon('trash') + ' Clear Family Record</button>'
        : '') +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">Save Rental Record</button>' +
      '</div>' +
      '</form>';

    UI.openModal('Manage ' + h.houseCode + ' (' + h.buildingName + ')', html, function (body) {
      var form = body.querySelector('#rental-edit-form');
      form.querySelector('#rnt-members').setAttribute('min', '0');
      form.querySelector('#rnt-members').setAttribute('max', '20');
      var clearBtn = body.querySelector('#rnt-clear-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', function () {
          UI.closeModal();
          UI.confirmDialog({
            title: 'Clear Rental Family Record',
            message: 'Remove the stored family details for ' + h.houseCode + '?',
            confirmLabel: 'Clear Record',
            onConfirm: function () {
              Store.updateRentalHouse(h.id, {
                familyName: '', familyMembers: 0, moveInDate: '',
                email: '', contactPrivate: '', notes: ''
              });
              UI.showToast('Cleared family record for ' + h.houseCode, 'info');
            }
          });
        });
      }
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var email = form.querySelector('#rnt-email').value.trim();
        var privatePhone = form.querySelector('#rnt-private-phone').value.trim();
        var membersVal = form.querySelector('#rnt-members').value;
        var members = membersVal === '' ? 0 : parseInt(membersVal, 10);

        var valid = true;
        var eErr = UI.validateEmail(email);
        if (eErr) { setError(form, 'rnt-email', eErr); valid = false; }
        var pErr = UI.validatePhone(privatePhone, false);
        if (pErr) { setError(form, 'rnt-private-phone', pErr); valid = false; }
        if (isNaN(members) || members < 0 || members > 20) {
          setError(form, 'rnt-members', 'Enter a number between 0 and 20.');
          valid = false;
        }
        if (!valid) return;

        var status = form.querySelector('#rnt-status').value;
        var isOcc = status === 'Occupied';
        Store.updateRentalHouse(h.id, {
          status: status,
          familyName: isOcc ? form.querySelector('#rnt-family').value.trim() : '',
          familyMembers: isOcc ? members : 0,
          moveInDate: isOcc ? form.querySelector('#rnt-movein').value : '',
          email: isOcc ? email : '',
          contactPrivate: isOcc ? privatePhone : '',
          notes: form.querySelector('#rnt-notes').value.trim()
        });
        UI.closeModal();
        UI.showToast('Updated ' + h.houseCode, 'success');
      });
    });
  }

  /* ======================== PROVIDER PROFILE & ADMIN FORM (Prompt 13) ======================== */
  function openProviderProfileModal(id) {
    var p = Store.getProviderById(id);
    if (!p) return;
    var isVerified = UI.isVerifiedProvider(p);
    var rSum = Store.getProviderRatingSummary(p);
    var reviews = Array.isArray(p.reviews) ? p.reviews : [];
    var currentUser = Auth ? Auth.getCurrentUser() : null;

    var reviewsListHtml = reviews.length
      ? reviews.map(function (rv) {
          return (
            '<div class="review-item">' +
            '<div class="review-head">' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
            '<span class="review-author">' + esc(rv.authorName) + '</span>' +
            (rv.isDemo ? '<span class="badge badge-warning">Demo Data</span>' : '<span class="badge badge-success">Resident</span>') +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
            UI.renderStars(rv.rating) +
            (canAdmin()
              ? '<button type="button" class="icon-btn" style="width:26px;height:26px;" title="Remove review" aria-label="Remove review" data-del-review="' + esc(rv.id) + '">' + UI.icon('trash') + '</button>'
              : '') +
            '</div>' +
            '</div>' +
            (rv.comment ? '<p class="review-comment">' + esc(rv.comment) + '</p>' : '') +
            '</div>'
          );
        }).join('')
      : '<p style="font-size:var(--text-xs);color:var(--text-muted);margin:8px 0 0;">No reviews yet. Be the first resident to rate this provider.</p>';

    var starBtnsHtml = [1, 2, 3, 4, 5].map(function (n) {
      return '<button type="button" class="star-pick-btn' + (n <= 5 ? ' active' : '') + '" data-star-val="' + n + '" aria-label="Rate ' + n + ' star' + (n === 1 ? '' : 's') + '">★</button>';
    }).join('');

    var html =
      (p.isDemo
        ? '<div class="form-alert" role="note"><strong>Fictional Demo Profile:</strong> This contact uses an inactive placeholder number until an Administrator enters and verifies a real provider number.</div>'
        : '') +
      '<div class="profile-hero">' +
      '<div class="avatar avatar-lg avatar-blue">' + esc(p.code.replace('SP-', '')) + '</div>' +
      '<div>' +
      '<h3 class="profile-name">' + esc(p.name) + '</h3>' +
      '<div class="profile-sub">' + esc(p.category + ' · ' + p.code) + '</div>' +
      '<div class="rating-inline" style="margin-bottom:6px;">' +
      (rSum.count ? UI.renderStars(rSum.average) + ' <span>' + rSum.average.toFixed(1) + ' / 5 (' + rSum.count + (rSum.isDemoOnly ? ' demo' : ' resident') + ')</span>' : '<span>Not rated yet</span>') +
      '</div>' +
      '<div class="badge-row">' +
      '<span class="badge badge-info">' + esc(p.category) + '</span>' +
      '<span class="badge badge-neutral">' + esc(p.availability) + '</span>' +
      (p.isDemo ? '<span class="badge badge-warning">Demo Profile</span>' : '') +
      (isVerified ? '<span class="badge badge-success">Verified Number</span>' : '<span class="badge badge-neutral">Pending Verification</span>') +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="profile-grid">' +
      profileItem('Category', p.category) +
      profileItem('Availability', p.availability) +
      profileItem('Working Hours', p.hours || '—') +
      profileItem('Experience', p.experienceLabel || '—') +
      profileItem('Specialties', p.specialties || '—', true) +
      profileItem('Coverage Area', p.coverageArea || Store.getFixedLocation().label) +
      profileItem('Contact Field', isVerified ? UI.formatPhone(p.phone) : p.placeholderContact) +
      profileItem('Profile Details', p.profileDetails || '—', true) +
      '</div>' +

      '<div class="review-section">' +
      '<h4 style="margin:0;font-size:var(--text-sm);font-weight:700;color:var(--text-primary);">Ratings &amp; Reviews (' + reviews.length + ')</h4>' +
      '<div class="review-list">' + reviewsListHtml + '</div>' +
      (currentUser
        ? '<form id="provider-review-form" class="review-form-box" novalidate>' +
          '<div style="font-size:var(--text-xs);font-weight:700;color:var(--text-primary);margin-bottom:8px;">Rate this Provider (as ' + esc(currentUser.name) + ')</div>' +
          '<div class="star-picker" role="radiogroup" aria-label="Star rating">' + starBtnsHtml + '</div>' +
          '<textarea id="prv-review-comment" class="form-control" style="margin-top:10px;min-height:66px;" placeholder="Share your experience (optional)..."></textarea>' +
          '<div style="display:flex;justify-content:flex-end;margin-top:8px;"><button type="submit" class="btn btn-primary btn-sm">Submit Rating</button></div>' +
          '</form>'
        : '') +
      '</div>' +

      '<div class="form-footer">' +
      (isVerified
        ? '<a class="btn btn-primary" href="' + esc(UI.telHref(p.phone)) + '">' + UI.icon('phone') + ' Call Now</a>'
        : '<button type="button" class="btn btn-secondary" disabled title="Disabled until verified by Administrator">' + UI.icon('phone') + ' Call Disabled (Unverified)</button>') +
      (canAdmin()
        ? '<button type="button" class="btn btn-primary" id="prv-edit-btn">' + UI.icon('edit') + ' Edit / Verify</button>'
        : '') +
      '<button type="button" class="btn btn-secondary" id="prv-close-btn">Close</button>' +
      '</div>';

    UI.openModal('Provider Profile · ' + p.code, html, function (body) {
      var selectedStars = 5;
      var starBtns = body.querySelectorAll('[data-star-val]');
      starBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedStars = parseInt(btn.getAttribute('data-star-val'), 10);
          starBtns.forEach(function (b) {
            var bv = parseInt(b.getAttribute('data-star-val'), 10);
            b.classList.toggle('active', bv <= selectedStars);
          });
        });
      });

      var revForm = body.querySelector('#provider-review-form');
      if (revForm && currentUser) {
        revForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var comment = body.querySelector('#prv-review-comment').value.trim();
          var res = Store.addProviderReview(p.id, {
            authorName: currentUser.name,
            authorId: currentUser.id,
            rating: selectedStars,
            comment: comment
          });
          if (!res.ok) {
            UI.showToast(res.error, 'error');
            return;
          }
          UI.showToast('Thank you! Your ' + selectedStars + '-star rating was saved.', 'success');
          openProviderProfileModal(p.id);
        });
      }

      body.querySelectorAll('[data-del-review]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!canAdmin()) return;
          Store.removeProviderReview(p.id, btn.getAttribute('data-del-review'));
          UI.showToast('Review removed', 'info');
          openProviderProfileModal(p.id);
        });
      });

      var editBtn = body.querySelector('#prv-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', function () {
          UI.closeModal();
          openProviderEditForm(p.id);
        });
      }
      body.querySelector('#prv-close-btn').addEventListener('click', UI.closeModal);
    });
  }

  function openProviderEditForm(id) {
    if (!canAdmin()) {
      UI.showToast('Administrator permission required to manage service providers.', 'error');
      return;
    }
    var existing = id ? Store.getProviderById(id) : null;
    var cats = Store.getProviderCategories();
    var p = existing || {
      categoryId: cats[0] ? cats[0].id : 'cat-plumbing',
      category: cats[0] ? cats[0].name : 'Plumbing',
      name: '', availability: 'Daily', hours: '8:00 AM – 7:00 PM',
      specialties: '', experienceLabel: '', profileDetails: '',
      phone: '', placeholderContact: 'Inactive placeholder — pending verification',
      verified: false, isDemo: false
    };

    var catOptsHtml = cats.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === p.categoryId ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');

    var html =
      '<form id="provider-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldInput('prv-name', 'Provider Name', p.name, 'text', true, 'Enter real or demo provider name', 'full') +
      '<div class="form-field"><label class="form-label" for="prv-cat">Category <span class="req">*</span></label><select id="prv-cat" class="form-control">' + catOptsHtml + '</select></div>' +
      fieldSelect('prv-avail', 'Availability', AVAILABILITY_OPTIONS, p.availability, true) +
      fieldInput('prv-hours', 'Working Hours', p.hours || '', 'text', false, 'e.g., 8:00 AM – 7:00 PM') +
      fieldInput('prv-exp', 'Experience / Credential', p.experienceLabel || '', 'text', false, 'e.g., 8 years experience') +
      fieldInput('prv-spec', 'Specialties', p.specialties || '', 'text', false, 'e.g., Pipe fitting, leak repair', 'full') +
      fieldInput('prv-phone', 'Verified Contact Number', p.phone || '', 'tel', false, 'Enter real 10-digit number to enable Call Now', 'full') +
      '<div class="form-field full"><label class="remember-check"><input type="checkbox" id="prv-verified"' + (p.verified ? ' checked' : '') + '> <span>Mark contact number as <strong>Verified</strong> (enables Call Now for residents)</span></label></div>' +
      '<div class="form-field full"><label class="remember-check"><input type="checkbox" id="prv-demo"' + (p.isDemo ? ' checked' : '') + '> <span>Label as fictional <strong>Demo Profile</strong></span></label></div>' +
      '<div class="form-field full"><label class="form-label" for="prv-details">Profile Details</label><textarea id="prv-details" class="form-control">' + esc(p.profileDetails || '') + '</textarea></div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Provider Profile' : 'Add Provider') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit / Verify ' + p.code : 'Add Service Provider', html, function (body) {
      var form = body.querySelector('#provider-form');
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var name = form.querySelector('#prv-name').value.trim();
        var phone = form.querySelector('#prv-phone').value.trim();
        var verified = form.querySelector('#prv-verified').checked;
        var valid = true;
        if (!name) { setError(form, 'prv-name', 'Provider name is required.'); valid = false; }
        var pErr = UI.validatePhone(phone, false);
        if (pErr) { setError(form, 'prv-phone', pErr); valid = false; }
        var digits = phone.replace(/\D/g, '');
        if (verified && (!digits || /^0+$/.test(digits) || digits.indexOf('00000') !== -1 || digits.length < 10)) {
          setError(form, 'prv-phone', 'Enter a real valid 10-digit phone number before marking Verified.');
          valid = false;
        }
        if (!valid) return;

        var catId = form.querySelector('#prv-cat').value;
        var catObj = cats.find(function (c) { return c.id === catId; }) || cats[0];
        var payload = {
          name: name,
          categoryId: catObj.id,
          category: catObj.name,
          availability: form.querySelector('#prv-avail').value,
          hours: form.querySelector('#prv-hours').value.trim(),
          experienceLabel: form.querySelector('#prv-exp').value.trim(),
          specialties: form.querySelector('#prv-spec').value.trim(),
          coverageArea: Store.getFixedLocation().label,
          profileDetails: form.querySelector('#prv-details').value.trim(),
          phone: phone,
          verified: verified,
          isDemo: form.querySelector('#prv-demo').checked
        };

        if (existing) {
          Store.updateProvider(existing.id, payload);
          UI.showToast('Updated ' + name, 'success');
        } else {
          Store.addProvider(payload);
          UI.showToast('Added provider ' + name, 'success');
        }
        UI.closeModal();
      });
    });
  }

  var ISSUE_CATEGORIES = [
    'Plumbing',
    'Electrical',
    'Water Supply',
    'Cleaning',
    'Security',
    'Road',
    'Building Maintenance',
    'Other'
  ];
  var ISSUE_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
  var ISSUE_STATUSES = ['Submitted', 'Under Review', 'Provider Assigned', 'In Progress', 'Resolved'];

  function issuePriorityBadge(priority) {
    if (priority === 'Urgent') return 'badge-danger';
    if (priority === 'High') return 'badge-warning';
    if (priority === 'Medium') return 'badge-info';
    return 'badge-neutral';
  }

  function issueStatusBadge(status) {
    if (status === 'Resolved') return 'badge-success';
    if (status === 'In Progress') return 'badge-primary';
    if (status === 'Provider Assigned') return 'badge-info';
    if (status === 'Under Review') return 'badge-warning';
    return 'badge-neutral';
  }

  function renderStatusStepper(currentStatus) {
    var activeIdx = ISSUE_STATUSES.indexOf(currentStatus);
    if (activeIdx === -1) activeIdx = 0;
    return (
      '<div class="status-stepper" role="list" aria-label="Complaint status progress">' +
      ISSUE_STATUSES.map(function (st, idx) {
        var cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'current' : '';
        var symbol = idx < activeIdx ? '✓' : String(idx + 1);
        return (
          '<div class="step-node ' + cls + '" role="listitem">' +
          '<span class="step-dot">' + symbol + '</span>' +
          '<span>' + esc(st) + '</span>' +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  function renderComplaintTrackerResult(trackQuery, user, isCoord) {
    var q = String(trackQuery || '').trim();
    if (!q) return '';
    var found = Store.getIssueById(q);
    if (!found || (!isCoord && (!user || found.reportedById !== user.id))) {
      return (
        '<div class="tracker-card" role="status">' +
        '<strong style="font-size:var(--text-sm);color:var(--danger);">No matching complaint found</strong>' +
        '<p style="margin:4px 0 0;font-size:var(--text-xs);color:var(--text-secondary);">Check the Complaint ID (e.g., <code>CMP-' + new Date().getFullYear() + '-0001</code>). Residents can track only their own submitted complaints.</p>' +
        '</div>'
      );
    }
    var histHtml = (found.history || []).map(function (h) {
      return '<div class="timeline-item"><strong>' + esc(h.status) + '</strong> · ' + esc(h.note) + ' <span style="color:var(--text-muted);">(' + esc(UI.formatRelativeTime(h.at)) + ')</span></div>';
    }).join('');
    return (
      '<div class="tracker-card" role="status">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">' +
      '<div class="badge-row">' +
      '<span class="complaint-id-chip">' + esc(found.complaintId) + '</span>' +
      '<span class="badge ' + issueStatusBadge(found.status) + '">' + esc(found.status) + '</span>' +
      '<span class="badge ' + issuePriorityBadge(found.priority) + '">' + esc(found.priority) + '</span>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="clear-track-complaint">Clear</button>' +
      '</div>' +
      '<h3 style="margin:10px 0 2px;font-size:var(--text-base);">' + esc(found.title) + '</h3>' +
      '<div style="font-size:var(--text-xs);color:var(--text-secondary);">' + esc(found.category + (found.locationRef ? ' · ' + found.locationRef : '') + (found.assignedProviderName ? ' · Assigned: ' + found.assignedProviderName : '')) + '</div>' +
      renderStatusStepper(found.status) +
      '<div class="form-label">Status Timeline</div>' +
      '<div class="timeline-list">' + histHtml + '</div>' +
      '</div>'
    );
  }

  /* ======================== ISSUE PORTAL (Prompts 18–20) ======================== */
  function renderIssues(statusFilter, trackQuery) {
    var user = Auth ? Auth.getCurrentUser() : null;
    var isCoord = Boolean(Auth && Auth.isCoordinatorOrAdmin());
    var activeStatus = statusFilter || 'all';
    var tracked = trackQuery || '';
    var issues = Store.getIssues(Object.assign(
      { status: activeStatus },
      isCoord ? {} : { reportedById: user ? user.id : '__none__' }
    ));

    var catOpts = ISSUE_CATEGORIES.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    var priOpts = ISSUE_PRIORITIES.map(function (p) {
      return '<option value="' + esc(p) + '"' + (p === 'Medium' ? ' selected' : '') + '>' + esc(p) + '</option>';
    }).join('');

    var statusFilterHtml = isCoord
      ? '<div class="pill-row" role="group" aria-label="Filter complaints by status">' +
        '<button type="button" class="filter-pill ' + (activeStatus === 'all' ? 'active' : '') + '" data-action="issue-status-filter" data-status="all">All</button>' +
        ISSUE_STATUSES.map(function (st) {
          return '<button type="button" class="filter-pill ' + (activeStatus === st ? 'active' : '') + '" data-action="issue-status-filter" data-status="' + esc(st) + '">' + esc(st) + '</button>';
        }).join('') +
        '</div>'
      : '';

    var listHtml = issues.length
      ? '<div class="card-grid">' +
        issues.map(function (item) {
          return (
            '<article class="entity-card">' +
            '<div class="entity-head">' +
            '<div class="entity-title-block">' +
            '<div class="badge-row" style="margin-bottom:6px;">' +
            '<span class="complaint-id-chip">' + esc(item.complaintId) + '</span>' +
            '<span class="badge ' + issueStatusBadge(item.status) + '">' + esc(item.status) + '</span>' +
            '<span class="badge ' + issuePriorityBadge(item.priority) + '">' + esc(item.priority) + '</span>' +
            '</div>' +
            '<h3 class="entity-name">' + esc(item.title) + '</h3>' +
            '<div class="entity-sub">' + esc(item.category + (item.locationRef ? ' · ' + item.locationRef : '')) + '</div>' +
            '</div>' +
            '</div>' +
            '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);line-height:1.5;">' + esc(item.description) + '</p>' +
            (item.photoDataUrl ? '<img class="issue-photo-thumb" src="' + esc(item.photoDataUrl) + '" alt="Uploaded issue photo">' : '') +
            '<div class="entity-details">' +
            '<div class="detail-line">' + UI.icon('user') + '<span>Reported by ' + esc(item.reportedByName) + '</span></div>' +
            (item.assignedProviderName ? '<div class="detail-line">' + UI.icon('wrench') + '<span>Assigned: ' + esc(item.assignedProviderName) + '</span></div>' : '') +
            '<div class="detail-line">' + UI.icon('clock') + '<span>' + esc(UI.formatRelativeTime(item.updatedAt)) + '</span></div>' +
            '</div>' +
            '<div class="entity-footer">' +
            '<div class="card-action-group">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="track-complaint" data-code="' + esc(item.complaintId) + '">Track Status</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="copy" data-value="' + esc(item.complaintId) + '" data-label="Complaint ID">' + UI.icon('copy') + ' Copy ID</button>' +
            (isCoord
              ? '<button type="button" class="btn btn-primary btn-sm" data-action="manage-issue" data-id="' + esc(item.id) + '">Review &amp; Assign</button>'
              : '') +
            '</div>' +
            '</div>' +
            '</article>'
          );
        }).join('') +
        '</div>'
      : '<div class="empty-state"><div class="empty-icon">' + UI.icon('clipboard') + '</div><h3 class="empty-title">No issues reported yet</h3><p class="empty-desc">Use the form above to report plumbing, electrical, water supply, cleaning, security, road, or maintenance issues.</p></div>';

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Issue Portal &amp; Complaint Tracking</h1>' +
      '<p class="page-subtitle">Report community issues in Coimbatore → Senjerimalai and track resolution progress using your Complaint ID.</p>' +
      '</div>' +
      '</div>' +

      '<section class="panel" style="margin-bottom:var(--space-5);">' +
      '<div class="panel-header"><h2 class="panel-title">Track Complaint by ID</h2><span class="badge badge-info">5-Step Live Status</span></div>' +
      '<div class="panel-body">' +
      '<form id="issue-track-form" style="display:flex;flex-wrap:wrap;gap:8px;" novalidate>' +
      '<input type="search" id="iss-track-input" class="form-control" style="flex:1 1 240px;" placeholder="Enter Complaint ID (e.g., CMP-' + new Date().getFullYear() + '-0001)" value="' + esc(tracked) + '" aria-label="Complaint ID">' +
      '<button type="submit" class="btn btn-primary">' + UI.icon('search') + ' Track Status</button>' +
      '</form>' +
      renderComplaintTrackerResult(tracked, user, isCoord) +
      '</div>' +
      '</section>' +

      '<section class="panel" style="margin-bottom:var(--space-5);">' +
      '<div class="panel-header"><h2 class="panel-title">Report a Community Issue</h2><span class="badge badge-primary">8 Categories</span></div>' +
      '<div class="panel-body">' +
      fixedLocationBanner() +
      '<form id="issue-submit-form" novalidate>' +
      '<div id="issue-form-error" class="auth-error" style="margin-bottom:12px;" hidden></div>' +
      '<div class="form-grid form-grid-2">' +
      '<div class="form-field"><label class="form-label" for="iss-category">Issue Category <span class="req">*</span></label><select id="iss-category" class="form-control">' + catOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label" for="iss-priority">Priority <span class="req">*</span></label><select id="iss-priority" class="form-control">' + priOpts + '</select></div>' +
      fieldInput('iss-title', 'Short Issue Title', '', 'text', true, 'e.g., Water tap leaking near stair landing', 'full') +
      fieldInput('iss-location', 'Flat / House / Area', user && user.unitRef ? user.unitRef : '', 'text', false, 'e.g., B1-102, RB-H1, or Parking Area', 'full') +
      '<div class="form-field full"><label class="form-label" for="iss-desc">Description <span class="req">*</span></label><textarea id="iss-desc" class="form-control" placeholder="Describe the issue clearly so the right service provider can resolve it quickly..." required></textarea></div>' +
      '<div class="form-field full">' +
      '<label class="form-label" for="iss-photo">Optional Photo Upload (JPG, PNG, WebP · max 2 MB)</label>' +
      '<input id="iss-photo" type="file" class="form-control" accept="image/jpeg,image/png,image/webp">' +
      '<div id="iss-photo-preview" class="issue-upload-preview" hidden></div>' +
      '</div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="submit" class="btn btn-primary">' + UI.icon('clipboard') + ' Submit Issue</button>' +
      '</div>' +
      '</form>' +
      '</div>' +
      '</section>' +

      '<section>' +
      '<h2 class="search-section-title" style="margin-bottom:var(--space-3);">' + UI.icon('clipboard') + ' ' + (isCoord ? 'All Community Issues (' : 'Your Reported Issues (') + issues.length + ')</h2>' +
      statusFilterHtml +
      listHtml +
      '</section>'
    );
  }

  function openManageIssueModal(issueId) {
    if (!Auth || !Auth.isCoordinatorOrAdmin()) {
      UI.showToast('Only Owners / Coordinators or Administrators can manage complaints.', 'error');
      return;
    }
    var item = Store.getIssueById(issueId);
    if (!item) return;
    var providers = Store.getProviders({});
    // Put matching category providers first for quick assignment
    providers.sort(function (a, b) {
      var am = a.category.toLowerCase() === item.category.toLowerCase() ? 0 : 1;
      var bm = b.category.toLowerCase() === item.category.toLowerCase() ? 0 : 1;
      return am - bm || a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    });

    var prvOpts = '<option value="">— Unassigned —</option>' +
      providers.map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === item.assignedProviderId ? ' selected' : '') + '>' +
          esc(p.name + ' [' + p.category + ' · ' + p.code + ']' + (UI.isVerifiedProvider(p) ? ' ✓' : ' (Demo)')) +
          '</option>';
      }).join('');

    var statusOpts = ISSUE_STATUSES.map(function (st) {
      return '<option value="' + esc(st) + '"' + (st === item.status ? ' selected' : '') + '>' + esc(st) + '</option>';
    }).join('');

    var histHtml = (item.history || []).map(function (h) {
      return '<div class="timeline-item"><strong>' + esc(h.status) + '</strong> · ' + esc(h.note) + ' <span style="color:var(--text-muted);">(' + esc(UI.formatRelativeTime(h.at)) + ')</span></div>';
    }).join('');

    var html =
      '<div class="badge-row" style="margin-bottom:10px;">' +
      '<span class="complaint-id-chip">' + esc(item.complaintId) + '</span>' +
      '<span class="badge ' + issuePriorityBadge(item.priority) + '">' + esc(item.priority) + '</span>' +
      '<span class="badge badge-info">' + esc(item.category) + '</span>' +
      '</div>' +
      '<h3 style="margin:0 0 4px;">' + esc(item.title) + '</h3>' +
      '<p style="margin:0 0 12px;font-size:var(--text-xs);color:var(--text-secondary);">' + esc(item.description) + '</p>' +
      (item.photoDataUrl ? '<img class="issue-photo-thumb" style="margin-bottom:12px;" src="' + esc(item.photoDataUrl) + '" alt="Issue photo">' : '') +
      '<form id="manage-issue-form" novalidate>' +
      '<div class="form-grid form-grid-2">' +
      '<div class="form-field"><label class="form-label" for="mi-status">Complaint Status</label><select id="mi-status" class="form-control">' + statusOpts + '</select></div>' +
      '<div class="form-field"><label class="form-label" for="mi-provider">Assign Service Provider</label><select id="mi-provider" class="form-control">' + prvOpts + '</select></div>' +
      '<div class="form-field full"><label class="form-label" for="mi-note">Coordinator Update Note (Notifies Resident)</label><textarea id="mi-note" class="form-control" placeholder="e.g., Plumber scheduled for tomorrow 10:00 AM"></textarea></div>' +
      '</div>' +
      '<div style="margin-top:14px;"><div class="form-label">Timeline History</div><div class="timeline-list">' + histHtml + '</div></div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">Save Update &amp; Notify Resident</button>' +
      '</div>' +
      '</form>';

    UI.openModal('Review Complaint · ' + item.complaintId, html, function (body) {
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      body.querySelector('#manage-issue-form').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var user = Auth.getCurrentUser();
        Store.updateIssue(item.id, {
          status: body.querySelector('#mi-status').value,
          assignedProviderId: body.querySelector('#mi-provider').value,
          note: body.querySelector('#mi-note').value.trim()
        }, user ? user.name : 'Coordinator');
        UI.closeModal();
        UI.showToast('Updated ' + item.complaintId + ' & notified resident', 'success');
      });
    });
  }

  function openNotificationsModal() {
    var user = Auth ? Auth.getCurrentUser() : null;
    if (!user) return;
    var items = Store.getNotificationsForUser(user);
    var listHtml = items.length
      ? '<div class="notif-list">' +
        items.map(function (n) {
          return (
            '<div class="notif-item' + (n.isRead ? '' : ' unread') + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<div class="notif-title">' + esc(n.title) + (n.isRead ? '' : ' <span class="badge badge-primary">New</span>') + '</div>' +
            '<span style="font-size:0.68rem;color:var(--text-muted);">' + esc(UI.formatRelativeTime(n.createdAt)) + '</span>' +
            '</div>' +
            '<div class="notif-msg">' + esc(n.message) + '</div>' +
            (n.complaintId
              ? '<div style="margin-top:6px;"><button type="button" class="btn btn-ghost btn-sm" style="padding-left:0;" data-notif-track="' + esc(n.complaintId) + '">Track ' + esc(n.complaintId) + ' →</button></div>'
              : '') +
            '</div>'
          );
        }).join('') +
        '</div>'
      : '<p style="font-size:var(--text-sm);color:var(--text-muted);margin:0;">No notifications yet. New complaints (for Coordinators/Admins) and status updates (for Residents) will appear here.</p>';

    var html =
      listHtml +
      '<div class="form-footer">' +
      (items.some(function (n) { return !n.isRead; }) ? '<button type="button" class="btn btn-primary btn-sm" id="notif-mark-all">Mark All Read</button>' : '') +
      '<button type="button" class="btn btn-secondary btn-sm" id="notif-close">Close</button>' +
      '</div>';

    UI.openModal('Notifications', html, function (body) {
      var markAll = body.querySelector('#notif-mark-all');
      if (markAll) {
        markAll.addEventListener('click', function () {
          Store.markAllNotificationsRead(user);
          UI.closeModal();
          UI.showToast('All notifications marked read', 'info');
        });
      }
      body.querySelectorAll('[data-notif-track]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var code = btn.getAttribute('data-notif-track');
          UI.closeModal();
          document.dispatchEvent(new CustomEvent('connecta:track-complaint', { detail: { code: code } }));
        });
      });
      body.querySelector('#notif-close').addEventListener('click', UI.closeModal);
    });
  }

  /* ======================== COMMUNITY ANNOUNCEMENTS (Prompt 22) ======================== */
  var ANNOUNCEMENT_CATEGORIES = [
    'Water Interruption',
    'Electricity Update',
    'Cleaning Schedule',
    'Maintenance Notice',
    'Community Meeting',
    'Other'
  ];

  function renderAnnouncements(categoryFilter) {
    var activeCat = categoryFilter || 'all';
    var items = Store.getAnnouncements({ category: activeCat });
    var pillsHtml =
      '<button type="button" class="filter-pill ' + (activeCat === 'all' ? 'active' : '') + '" data-action="ann-cat" data-category="all">All</button>' +
      ANNOUNCEMENT_CATEGORIES.map(function (cat) {
        return '<button type="button" class="filter-pill ' + (activeCat === cat ? 'active' : '') + '" data-action="ann-cat" data-category="' + esc(cat) + '">' + esc(cat) + '</button>';
      }).join('');

    var cardsHtml = items.length
      ? '<div class="stack">' +
        items.map(function (a) {
          return (
            '<article class="entity-card">' +
            '<div class="entity-head">' +
            '<div class="entity-title-block">' +
            '<div class="badge-row" style="margin-bottom:6px;">' +
            (a.pinned ? '<span class="badge badge-primary">Pinned</span>' : '') +
            '<span class="badge badge-info">' + esc(a.category) + '</span>' +
            (a.priority === 'Urgent' || a.priority === 'High' ? '<span class="badge badge-danger">' + esc(a.priority) + '</span>' : '') +
            (a.isDemo ? '<span class="badge badge-warning">Demo Notice</span>' : '') +
            '</div>' +
            '<h3 class="entity-name">' + esc(a.title) + '</h3>' +
            '<div class="entity-sub">Published by ' + esc(a.publishedBy) + (a.effectiveDate ? ' · Date: ' + esc(a.effectiveDate) : '') + '</div>' +
            '</div>' +
            (canAdmin()
              ? '<div class="card-action-group">' +
                '<button type="button" class="icon-btn" title="Edit announcement" aria-label="Edit ' + esc(a.title) + '" data-action="edit-announcement" data-id="' + esc(a.id) + '">' + UI.icon('edit') + '</button>' +
                '<button type="button" class="icon-btn" title="Delete announcement" aria-label="Delete ' + esc(a.title) + '" data-action="delete-announcement" data-id="' + esc(a.id) + '">' + UI.icon('trash') + '</button>' +
                '</div>'
              : '') +
            '</div>' +
            '<p style="margin:0;font-size:var(--text-sm);color:var(--text-secondary);line-height:1.6;">' + esc(a.body) + '</p>' +
            '</article>'
          );
        }).join('') +
        '</div>'
      : '<div class="empty-state"><div class="empty-icon">' + UI.icon('megaphone') + '</div><h3 class="empty-title">No announcements in this category</h3><p class="empty-desc">Administrators can publish water, electricity, cleaning, maintenance, and meeting updates here.</p></div>';

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Community Announcements</h1>' +
      '<p class="page-subtitle">Water interruptions, electricity updates, cleaning schedules, maintenance notices, and meeting alerts for Coimbatore → Senjerimalai.</p>' +
      '</div>' +
      '<div class="page-actions">' +
      (canAdmin() ? '<button type="button" class="btn btn-primary" data-action="new-announcement">' + UI.icon('plus') + ' Publish Update</button>' : '') +
      '</div>' +
      '</div>' +
      '<div class="pill-row" role="group" aria-label="Announcement categories">' + pillsHtml + '</div>' +
      cardsHtml
    );
  }

  function openAnnouncementForm(id) {
    if (!canAdmin()) {
      UI.showToast('Only authorized Administrators can publish announcements.', 'error');
      return;
    }
    var existing = id ? Store.getAnnouncementById(id) : null;
    var a = existing || {
      title: '', category: 'Water Interruption', priority: 'Normal',
      pinned: false, effectiveDate: '', body: ''
    };
    var catOpts = ANNOUNCEMENT_CATEGORIES.map(function (c) {
      return '<option value="' + esc(c) + '"' + (c === a.category ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');

    var html =
      '<form id="ann-form" novalidate>' +
      fixedLocationBanner() +
      '<div class="form-grid form-grid-2">' +
      fieldInput('ann-title', 'Headline', a.title, 'text', true, 'e.g., Water supply maintenance tomorrow', 'full') +
      '<div class="form-field"><label class="form-label" for="ann-cat">Category</label><select id="ann-cat" class="form-control">' + catOpts + '</select></div>' +
      fieldSelect('ann-priority', 'Priority', ['Normal', 'High', 'Urgent'], a.priority, true) +
      fieldInput('ann-date', 'Effective / Event Date (Optional)', a.effectiveDate || '', 'date', false, '', 'full') +
      '<div class="form-field full"><label class="form-label" for="ann-body">Notice Details <span class="req">*</span></label><textarea id="ann-body" class="form-control" required placeholder="Share full timing, affected buildings, and instructions...">' + esc(a.body) + '</textarea><span class="form-error" data-error-for="ann-body" hidden></span></div>' +
      '<div class="form-field full"><label class="remember-check"><input type="checkbox" id="ann-pinned"' + (a.pinned ? ' checked' : '') + '> Pin announcement to top of board</label></div>' +
      '</div>' +
      '<div class="form-footer">' +
      '<button type="button" class="btn btn-secondary" data-form-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Publish Update') + '</button>' +
      '</div>' +
      '</form>';

    UI.openModal(existing ? 'Edit Announcement' : 'Publish Community Announcement', html, function (body) {
      var form = body.querySelector('#ann-form');
      body.querySelector('[data-form-cancel]').addEventListener('click', UI.closeModal);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        clearErrors(form);
        var title = form.querySelector('#ann-title').value.trim();
        var text = form.querySelector('#ann-body').value.trim();
        var ok = true;
        if (!title) { setError(form, 'ann-title', 'Headline is required.'); ok = false; }
        if (!text) { setError(form, 'ann-body', 'Announcement details are required.'); ok = false; }
        if (!ok) return;
        var payload = {
          title: title,
          category: form.querySelector('#ann-cat').value,
          priority: form.querySelector('#ann-priority').value,
          effectiveDate: form.querySelector('#ann-date').value,
          pinned: form.querySelector('#ann-pinned').checked,
          body: text
        };
        if (existing) {
          Store.updateAnnouncement(existing.id, payload);
          UI.showToast('Updated announcement', 'success');
        } else {
          var user = Auth.getCurrentUser();
          Store.addAnnouncement(payload, user ? user.name : 'Administrator');
          UI.showToast('Announcement published & residents notified', 'success');
        }
        UI.closeModal();
      });
    });
  }

  /* ======================== FIRST-TIME WELCOME TUTORIAL (Prompt 23) ======================== */
  var TUTORIAL_STEPS = [
    {
      icon: 'home',
      badge: 'Step 1 of 6 · Welcome',
      title: 'Welcome to Connecta',
      description: 'Your residential community management app permanently configured for Coimbatore → Senjerimalai (641665). Everything is organized in one clean, mobile-friendly place.'
    },
    {
      icon: 'building',
      badge: 'Step 2 of 6 · Buildings & Directory',
      title: 'Apartments, Rentals & Directory',
      description: 'Browse 3 apartment buildings (30 flats: 19 sold, 11 unsold), the separate Rental Building (6 houses: 3 occupied, 3 vacant), and the 22-entry Community Directory. Resident phone numbers stay strictly private.'
    },
    {
      icon: 'phone',
      badge: 'Step 3 of 6 · Verified Calling',
      title: 'Call Portal & 36 Service Providers',
      description: 'Explore 7 service categories, demo profiles, and 5-star ratings. Residents can call only service providers whose phone numbers have been verified by an Administrator.'
    },
    {
      icon: 'clipboard',
      badge: 'Step 4 of 6 · Issues & Tracking',
      title: 'Report & Track Complaints',
      description: 'Report plumbing, electrical, water, cleaning, security, road, or maintenance issues with optional photos. Receive a unique Complaint ID and track all 5 resolution steps with live alerts.'
    },
    {
      icon: 'megaphone',
      badge: 'Step 5 of 6 · Notices',
      title: 'Community Announcements',
      description: 'Read official updates on water interruptions, electricity schedules, cleaning drives, maintenance notices, and monthly meetings published by authorized Administrators.'
    },
    {
      icon: 'shield',
      badge: 'Step 6 of 6 · Safety',
      title: 'Emergency Help (112)',
      description: 'Get instant one-tap access to India\'s unified 112 helpline, Ambulance (108), Fire & Rescue (101), and Police (100), plus one-tap address copying for fast dispatch.'
    }
  ];

  function renderTutorialCard(stepIndex) {
    var total = TUTORIAL_STEPS.length;
    var idx = Math.max(0, Math.min(total - 1, Number(stepIndex) || 0));
    var step = TUTORIAL_STEPS[idx];
    var isFirst = idx === 0;
    var isLast = idx === total - 1;

    var dotsHtml = TUTORIAL_STEPS.map(function (_, i) {
      return '<button type="button" class="tutorial-dot' + (i === idx ? ' active' : '') + '" data-tut-step="' + i + '" aria-label="Go to step ' + (i + 1) + '"></button>';
    }).join('');

    return (
      '<div class="tutorial-card">' +
      '<div class="tutorial-banner">' +
      '<div class="hero-eyebrow" style="margin-bottom:14px;">' + esc(step.badge) + '</div>' +
      '<div class="tutorial-icon-circle">' + UI.icon(step.icon) + '</div>' +
      '<div style="font-size:var(--text-xs);color:#dbeafe;font-weight:600;">Coimbatore → Senjerimalai · Connecta</div>' +
      '</div>' +
      '<div class="tutorial-body">' +
      '<h2 class="tutorial-title" id="tut-step-title">' + esc(step.title) + '</h2>' +
      '<p class="tutorial-desc">' + esc(step.description) + '</p>' +
      '<div class="tutorial-dots" role="group" aria-label="Tutorial steps">' + dotsHtml + '</div>' +
      '</div>' +
      '<div class="tutorial-footer">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="tut-skip-btn">Skip</button>' +
      '<div style="display:flex;gap:8px;">' +
      (!isFirst ? '<button type="button" class="btn btn-secondary btn-sm" id="tut-prev-btn">Back</button>' : '') +
      (isLast
        ? '<button type="button" class="btn btn-primary btn-sm" id="tut-start-btn">Get Started</button>'
        : '<button type="button" class="btn btn-primary btn-sm" id="tut-next-btn">Next →</button>' +
          '<button type="button" class="btn btn-accent btn-sm" id="tut-start-btn">Get Started</button>') +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  /* ======================== HOW IT WORKS & HELP/SUPPORT (Prompt 24) ======================== */
  function renderHowItWorks() {
    var loc = Store.getFixedLocation();
    var guides = [
      {
        icon: 'user',
        title: '1. Registration & Login',
        text: 'Create an account with your name, email, optional flat/house reference, and a strong password (min 8 chars with letters and numbers). The location is permanently fixed to ' + loc.label + '. Self-registered accounts start as Residents; authorized Administrators assign Owner / Coordinator and Admin roles.'
      },
      {
        icon: 'users',
        title: '2. Community Directory Usage',
        text: 'View all 30 flats across Buildings 1–3 (19 sold, 11 unsold), the Rental Building (6 houses: 3 occupied, 3 vacant), and the 22-entry Community Directory. Filter by building, resident type, or search query. Personal phone numbers of residents are hidden for privacy.'
      },
      {
        icon: 'phone',
        title: '3. Service-Provider Calling',
        text: 'Open the Call Portal to browse all 7 service categories (36 providers total). Click a category to view individual provider cards, 5-star ratings, and availability. Call Now is enabled strictly after an Administrator enters and verifies a real provider phone number.'
      },
      {
        icon: 'clipboard',
        title: '4. Complaint Submission',
        text: 'Visit the Issue Portal to report Plumbing, Electrical, Water Supply, Cleaning, Security, Road, Building Maintenance, or Other issues. Add a description, choose priority (Low to Urgent), and optionally upload a JPG, PNG, or WebP photo (up to 2 MB). Every issue gets a unique Complaint ID.'
      },
      {
        icon: 'search',
        title: '5. Complaint Tracking & Alerts',
        text: 'Enter your Complaint ID (e.g., CMP-2026-0001) in the tracker to view live progress across 5 steps: Submitted, Under Review, Provider Assigned, In Progress, and Resolved. Check the top Notification Bell whenever Owners / Coordinators update status or assign a provider.'
      },
      {
        icon: 'megaphone',
        title: '6. Community Announcements',
        text: 'Check Announcements for water interruptions, electricity updates, cleaning schedules, maintenance notices, and monthly meetings. Authorized Administrators publish and pin updates, automatically alerting community members.'
      }
    ];

    var cardsHtml = guides.map(function (g) {
      return (
        '<article class="entity-card">' +
        '<div class="entity-head">' +
        '<span class="kpi-icon blue">' + UI.icon(g.icon) + '</span>' +
        '<div class="entity-title-block"><h3 class="entity-name">' + esc(g.title) + '</h3></div>' +
        '</div>' +
        '<p style="margin:0;font-size:var(--text-xs);color:var(--text-secondary);line-height:1.6;">' + esc(g.text) + '</p>' +
        '</article>'
      );
    }).join('');

    return (
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">How It Works &amp; Support</h1>' +
      '<p class="page-subtitle">Permanent guide to using Connecta at ' + esc(loc.label) + ' (' + esc(loc.pincode) + ').</p>' +
      '</div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-primary" data-action="open-tutorial">' + UI.icon('help') + ' Replay Welcome Tutorial</button>' +
      '</div>' +
      '</div>' +

      '<section class="card-grid" style="margin-bottom:var(--space-6);" aria-label="Feature guides">' +
      cardsHtml +
      '</section>' +

      '<section class="panel" aria-label="Help and Support">' +
      '<div class="panel-header"><h2 class="panel-title">Help &amp; Support</h2><span class="badge badge-info">FAQ &amp; Assistance</span></div>' +
      '<div class="panel-body stack" style="gap:12px;">' +
      '<details class="review-item"><summary class="review-author" style="cursor:pointer;">Why is the Call Now button disabled on some providers?</summary><p class="review-comment">Demo service providers use inactive placeholder numbers until an Administrator verifies and saves a real 10-digit phone number. Once verified, Call Now activates automatically for residents.</p></details>' +
      '<details class="review-item"><summary class="review-author" style="cursor:pointer;">Why can\'t I see or call other residents\' phone numbers?</summary><p class="review-comment">Connecta strictly protects apartment owners\' and rental residents\' privacy. Personal numbers are never displayed or callable in resident views.</p></details>' +
      '<details class="review-item"><summary class="review-author" style="cursor:pointer;">Where do I find my Complaint ID after submitting an issue?</summary><p class="review-comment">Each submitted complaint displays a blue ID badge (for example, <code>CMP-' + new Date().getFullYear() + '-0001</code>) with a Copy ID button in the Issue Portal and in your Notification Bell alerts.</p></details>' +
      '<details class="review-item"><summary class="review-author" style="cursor:pointer;">How do I change my password or account access?</summary><p class="review-comment">Click the Account button in the top bar (or the key icon in the sidebar) to change your password or sign out. Contact an Administrator to upgrade a Resident account to Owner / Coordinator.</p></details>' +
      '<div class="fixed-location-banner" style="margin:6px 0 0;justify-content:space-between;flex-wrap:wrap;">' +
      '<span><strong>Community Support Desk:</strong> ' + esc(loc.label) + ' — Contact your authorized Administrator or submit a ticket through the Issue Portal.</span>' +
      '<div class="card-action-group">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="nav" data-view="issues">Open Issue Portal</button>' +
      '<button type="button" class="btn btn-danger btn-sm" data-action="nav" data-view="emergency">Emergency 112</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  global.Connecta.Views = {
    renderHome: renderHome,
    renderResidents: renderResidents,
    renderApartments: renderApartments,
    renderRentals: renderRentals,
    renderCallPortal: renderCallPortal,
    renderIssues: renderIssues,
    renderAnnouncements: renderAnnouncements,
    renderHowItWorks: renderHowItWorks,
    openAnnouncementForm: openAnnouncementForm,
    TUTORIAL_STEPS: TUTORIAL_STEPS,
    renderTutorialCard: renderTutorialCard,
    openManageIssueModal: openManageIssueModal,
    openNotificationsModal: openNotificationsModal,
    openFlatModal: openFlatModal,
    openFlatEditForm: openFlatEditForm,
    openRentalHouseModal: openRentalHouseModal,
    openRentalHouseEditForm: openRentalHouseEditForm,
    openProviderProfileModal: openProviderProfileModal,
    openProviderEditForm: openProviderEditForm,
    renderStreets: renderStreets,
    renderServices: renderServices,
    renderEmergency: renderEmergency,
    renderManage: renderManage,
    renderGlobalSearch: renderGlobalSearch,
    renderAuthScreen: renderAuthScreen,
    openAccountModal: openAccountModal,
    openQuickAddChooser: openQuickAddChooser,
    openResidentProfile: openResidentProfile,
    openResidentForm: openResidentForm,
    openServiceForm: openServiceForm,
    openEmergencyForm: openEmergencyForm,
    openStreetForm: openStreetForm,
    confirmDeleteResident: confirmDeleteResident
  };
})(window);
