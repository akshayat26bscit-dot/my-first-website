/* Connecta – Initial Sample Directory for Senjerimalai, Coimbatore
 * Note: Individual resident, shop, and non-shortcode local office phone numbers
 * are clearly fictional sample placeholders for demonstration.
 */
(function (global) {
  'use strict';

  global.Connecta = global.Connecta || {};

  // Permanently fixed community location (immutable across registration, login, and imports)
  var FIXED_LOCATION = Object.freeze({
    city: 'Coimbatore',
    locality: 'Senjerimalai',
    state: 'Tamil Nadu',
    pincode: '641665',
    taluk: 'Sulur',
    label: 'Coimbatore → Senjerimalai',
    landmark: 'Senjerimalai Sri Subramanya Swamy Hill Temple',
    locked: true
  });
  global.Connecta.FIXED_LOCATION = FIXED_LOCATION;

  var SAMPLE_TIME_BASE = Date.parse('2026-12-20T09:00:00+05:30');
  function hoursAgo(hours) {
    return new Date(SAMPLE_TIME_BASE - hours * 3600 * 1000).toISOString();
  }

  var SEED_BUILDINGS = [
    {
      id: 'bld-1',
      number: 1,
      code: 'B1',
      name: 'Building 1',
      floors: 2,
      flatsPerFloor: 5,
      totalFlats: 10,
      description: 'Residential Apartment Building 1 (7 sold, 3 unsold)'
    },
    {
      id: 'bld-2',
      number: 2,
      code: 'B2',
      name: 'Building 2',
      floors: 2,
      flatsPerFloor: 5,
      totalFlats: 10,
      description: 'Residential Apartment Building 2 (8 sold, 2 unsold)'
    },
    {
      id: 'bld-3',
      number: 3,
      code: 'B3',
      name: 'Building 3',
      floors: 2,
      flatsPerFloor: 5,
      totalFlats: 10,
      description: 'Residential Apartment Building 3 (4 sold, 6 unsold)'
    }
  ];

  var SOLD_FLATS_BY_BUILDING = {
    'bld-1': ['101', '102', '103', '104', '105', '201', '202'], // Prompt 6: 7 sold, 3 unsold
    'bld-2': ['101', '102', '103', '104', '105', '201', '202', '203'], // Prompt 7: 8 sold, 2 unsold
    'bld-3': ['101', '102', '103', '104'] // Prompt 8: 4 sold, 6 unsold
  };

  var CONFIGURED_BUILDINGS = {
    'bld-1': true,
    'bld-2': true,
    'bld-3': true
  };

  function buildSeedFlats() {
    var list = [];
    SEED_BUILDINGS.forEach(function (bld) {
      var configured = Boolean(CONFIGURED_BUILDINGS[bld.id]);
      var soldSet = SOLD_FLATS_BY_BUILDING[bld.id] || [];
      for (var floor = 1; floor <= bld.floors; floor++) {
        for (var unit = 1; unit <= bld.flatsPerFloor; unit++) {
          var flatNumber = String(floor * 100 + unit);
          var unitCode = bld.code + '-' + flatNumber;
          var status = 'Unassigned';
          if (configured) {
            status = soldSet.indexOf(flatNumber) !== -1 ? 'Sold' : 'Unsold';
          }
          list.push({
            id: 'flat-' + bld.code.toLowerCase() + '-' + flatNumber,
            buildingId: bld.id,
            buildingNumber: bld.number,
            buildingName: bld.name,
            buildingCode: bld.code,
            floor: floor,
            flatNumber: flatNumber,
            unitCode: unitCode,
            status: status,
            ownerName: '',
            occupancyStatus: '',
            familyMembers: 0,
            ownerEmail: '',
            ownerContactPrivate: '',
            ownerNotes: '',
            updatedAt: hoursAgo(12)
          });
        }
      }
    });
    return list;
  }

  var SEED_RENTAL_BUILDING = {
    id: 'rnt-bld-1',
    code: 'RB',
    name: 'Rental Building',
    totalHouses: 6,
    description: 'Separate rental building with 6 houses (3 occupied, 3 vacant).'
  };

  function buildSeedRentalHouses() {
    var list = [];
    for (var i = 1; i <= 6; i++) {
      var isOccupied = i <= 3; // Prompt 9: 3 occupied, 3 vacant
      list.push({
        id: 'rental-h' + i,
        buildingId: SEED_RENTAL_BUILDING.id,
        buildingName: SEED_RENTAL_BUILDING.name,
        houseNumber: String(i),
        houseCode: 'RB-H' + i,
        status: isOccupied ? 'Occupied' : 'Vacant',
        familyName: '',
        familyMembers: 0,
        moveInDate: '',
        email: '',
        contactPrivate: '',
        notes: '',
        updatedAt: hoursAgo(12)
      });
    }
    return list;
  }

  var SEED_SERVICE_CATEGORIES = [
    { id: 'cat-plumbing', name: 'Plumbing', slug: 'plumbing', expectedCount: 2, icon: 'droplet', description: 'Pipe leaks, taps, motors, drainage, and bathroom fittings.' },
    { id: 'cat-electrical', name: 'Electrical', slug: 'electrical', expectedCount: 5, icon: 'zap', description: 'Wiring, switches, MCBs, lighting, fans, and inverter checks.' },
    { id: 'cat-water', name: 'Water Supply', slug: 'water-supply', expectedCount: 4, icon: 'waves', description: 'Overhead tanks, drinking water cans, borewell & tanker supply.' },
    { id: 'cat-cleaning', name: 'Cleaning', slug: 'cleaning', expectedCount: 10, icon: 'sparkles', description: 'Common area sweeping, waste pickup, deep cleaning & sanitization.' },
    { id: 'cat-security', name: 'Security', slug: 'security', expectedCount: 6, icon: 'shield', description: 'Gate security, night patrol, visitor logs & CCTV monitoring.' },
    { id: 'cat-carpentry', name: 'Carpentry', slug: 'carpentry', expectedCount: 4, icon: 'hammer', description: 'Doors, locks, windows, cabinets, and woodwork repairs.' },
    { id: 'cat-maintenance', name: 'General Maintenance', slug: 'general-maintenance', expectedCount: 5, icon: 'wrench', description: 'Painting, masonry, welding, lift support & building upkeep.' }
  ];

  function buildSeedProviders() {
    var list = [];
    var idx = 1;
    var availCycle = ['Daily', 'On Call', '24×7', 'Weekdays'];
    var specialtiesByCat = {
      'Plumbing': ['Leak repair & pipe fitting', 'Motor, tap & drainage service'],
      'Electrical': ['House wiring & switches', 'MCB & phase troubleshooting', 'Lighting & ceiling fans', 'Inverter & backup checks', 'Common-area lighting upkeep'],
      'Water Supply': ['20L drinking water delivery', 'Overhead tank cleaning', 'Borewell & valve support', 'Emergency water tanker'],
      'Cleaning': ['Staircase & corridor sweeping', 'Doorstep waste collection', 'Restroom sanitization', 'Deep home cleaning', 'Terrace & parking wash', 'Glass & window cleaning', 'Garden & yard upkeep', 'Water sump scrubbing', 'Post-repair cleanup', 'General hygiene support'],
      'Security': ['Main gate day watch', 'Night patrol duty', 'Visitor register log', 'Parking & entry control', 'CCTV desk monitoring', 'Relief shift guard'],
      'Carpentry': ['Door locks & hinges', 'Window frames & mesh', 'Kitchen cabinets & shelves', 'Furniture assembly & repair'],
      'General Maintenance': ['Interior/exterior painting', 'Minor masonry & tiling', 'Welding & gate repair', 'Waterproofing & seepage', 'General handyman tasks']
    };
    SEED_SERVICE_CATEGORIES.forEach(function (cat) {
      var specs = specialtiesByCat[cat.name] || [];
      for (var i = 1; i <= cat.expectedCount; i++) {
        var num = ('0' + i).slice(-2);
        var globalNum = ('0' + idx).slice(-2);
        var spec = specs[(i - 1) % Math.max(1, specs.length)] || cat.name;
        list.push({
          id: 'prv-' + cat.slug + '-' + num,
          categoryId: cat.id,
          category: cat.name,
          name: 'Demo ' + cat.name + ' Provider ' + num,
          code: 'SP-' + globalNum,
          availability: availCycle[(i - 1) % availCycle.length],
          hours: cat.name === 'Security' ? 'Shift-based (24×7 coverage)' : '8:00 AM – 7:00 PM',
          specialties: spec,
          experienceLabel: 'Demo placeholder (verify locally)',
          coverageArea: FIXED_LOCATION.label,
          profileDetails: 'Fictional demo profile (' + spec + ') for ' + cat.name.toLowerCase() + ' services at ' + FIXED_LOCATION.label + '. Contact is an inactive placeholder until an Administrator enters and verifies a real provider number.',
          phone: '',
          placeholderContact: '+91 00000 000' + globalNum + ' (Inactive Demo)',
          verified: false,
          isDemo: true,
          reviews: [
            {
              id: 'rev-demo-' + globalNum,
              authorName: 'Demo Sample Review',
              rating: 3 + (idx % 3),
              comment: 'Sample demo feedback only — actual resident reviews will appear here once submitted.',
              isDemo: true,
              createdAt: hoursAgo(24 + idx)
            }
          ],
          updatedAt: hoursAgo(6 + idx)
        });
        idx += 1;
      }
    });
    return list;
  }

  global.Connecta.SEED_DATA = {
    schemaVersion: 1,
    community: {
      name: 'Connecta – Local Community',
      locality: FIXED_LOCATION.locality,
      city: FIXED_LOCATION.city,
      state: FIXED_LOCATION.state,
      pincode: FIXED_LOCATION.pincode,
      taluk: FIXED_LOCATION.taluk,
      locationLabel: FIXED_LOCATION.label,
      locationLocked: true,
      landmark: FIXED_LOCATION.landmark,
      meetingNote: 'Monthly residents meeting: First Sunday, 10:00 AM',
      waterSupplyNote: 'Morning supply: 6:00 AM – 8:00 AM (alternate days)',
      wasteCollectionNote: 'Doorstep collection: Daily before 8:30 AM'
    },
    buildings: SEED_BUILDINGS,
    flats: buildSeedFlats(),
    rentalBuilding: SEED_RENTAL_BUILDING,
    rentalHouses: buildSeedRentalHouses(),
    serviceCategories: SEED_SERVICE_CATEGORIES,
    providers: buildSeedProviders(),
    issues: [],
    notifications: [],
    announcements: [
      {
        id: 'ann-demo-01',
        title: 'Overhead Tank Cleaning & Water Schedule (Demo Notice)',
        category: 'Water Interruption',
        priority: 'High',
        pinned: true,
        isDemo: true,
        effectiveDate: '2026-12-27',
        body: 'Sample demo announcement: Morning water supply timing will pause briefly during quarterly overhead tank cleaning. Replace with live schedules published by the Administrator.',
        publishedBy: 'Demo Administrator',
        createdAt: hoursAgo(6),
        updatedAt: hoursAgo(6)
      },
      {
        id: 'ann-demo-02',
        title: 'Common Corridor & Parking Cleaning (Demo Notice)',
        category: 'Cleaning Schedule',
        priority: 'Normal',
        pinned: false,
        isDemo: true,
        effectiveDate: '2026-12-28',
        body: 'Sample demo announcement: Staircase, corridor, and parking sweeping across Buildings 1–3 and Rental Building takes place every morning between 7:00 AM and 8:30 AM.',
        publishedBy: 'Demo Administrator',
        createdAt: hoursAgo(18),
        updatedAt: hoursAgo(18)
      },
      {
        id: 'ann-demo-03',
        title: 'Monthly Community Meeting (Demo Notice)',
        category: 'Community Meeting',
        priority: 'Normal',
        pinned: false,
        isDemo: true,
        effectiveDate: '2027-01-03',
        body: 'Sample demo announcement: First-Sunday community meeting for Senjerimalai apartment owners and rental residents. Agenda includes maintenance review and service provider verification.',
        publishedBy: 'Demo Administrator',
        createdAt: hoursAgo(30),
        updatedAt: hoursAgo(30)
      }
    ],
    streets: [
      {
        id: 'str-temple-road',
        name: 'Temple Road',
        code: 'TR',
        zone: 'East Slope',
        description: 'Main approach lane leading toward the Senjerimalai hill temple steps.'
      },
      {
        id: 'str-hill-view',
        name: 'Hill View Street',
        code: 'HV',
        zone: 'North Side',
        description: 'Quiet residential stretch facing the eastern hillock breeze.'
      },
      {
        id: 'str-sulur-main',
        name: 'Sulur Main Road',
        code: 'SM',
        zone: 'West Entry',
        description: 'Connector road with mixed residences and daily provision shops.'
      },
      {
        id: 'str-palladam-road',
        name: 'Palladam Road',
        code: 'PR',
        zone: 'South Side',
        description: 'Residential plots and farm-adjacent homes toward Palladam junction.'
      },
      {
        id: 'str-agraharam',
        name: 'Agraharam Lane',
        code: 'AL',
        zone: 'Old Village',
        description: 'Traditional courtyard homes near the community hall and pond.'
      },
      {
        id: 'str-kaveri-nagar',
        name: 'Kaveri Nagar',
        code: 'KN',
        zone: 'Extension',
        description: 'Newer family layout with wide streets and independent houses.'
      }
    ],
    residents: [
      {
        id: 'res-101',
        name: 'Senthil Kumar R',
        doorNo: '12A',
        street: 'Temple Road',
        householdType: 'Owner',
        status: 'Active',
        role: 'President',
        phone: '9842000101',
        altPhone: '9842000102',
        email: 'senthil.r@example.com',
        familyCount: 4,
        vehicleNo: 'TN 37 AB 1024',
        bloodGroup: 'O+',
        occupation: 'Agricultural Engineer',
        notes: 'Coordinates monthly community meetings and temple festival logistics. (Sample contact)',
        updatedAt: hoursAgo(2)
      },
      {
        id: 'res-102',
        name: 'Meenakshi Sundaram',
        doorNo: '4',
        street: 'Agraharam Lane',
        householdType: 'Owner',
        status: 'Active',
        role: 'Secretary',
        phone: '9842000103',
        altPhone: '',
        email: 'meenakshi.s@example.com',
        familyCount: 3,
        vehicleNo: 'TN 37 CD 2210',
        bloodGroup: 'A+',
        occupation: 'School Teacher',
        notes: 'Maintains household directory register and meeting minutes. (Sample contact)',
        updatedAt: hoursAgo(5)
      },
      {
        id: 'res-103',
        name: 'Balasubramanian P',
        doorNo: '18',
        street: 'Hill View Street',
        householdType: 'Owner',
        status: 'Active',
        role: 'Treasurer',
        phone: '9842000104',
        altPhone: '',
        email: 'bala.p@example.com',
        familyCount: 5,
        vehicleNo: 'TN 37 EF 3309',
        bloodGroup: 'B+',
        occupation: 'Chartered Accountant',
        notes: 'Handles street maintenance and festival contributions. (Sample contact)',
        updatedAt: hoursAgo(9)
      },
      {
        id: 'res-104',
        name: 'Kavitha Rajendran',
        doorNo: '27',
        street: 'Kaveri Nagar',
        householdType: 'Family',
        status: 'Active',
        role: 'Street Coordinator',
        phone: '9842000105',
        altPhone: '9842000106',
        email: 'kavitha.r@example.com',
        familyCount: 4,
        vehicleNo: 'TN 37 GH 4412',
        bloodGroup: 'AB+',
        occupation: 'IT Consultant',
        notes: 'Kaveri Nagar coordinator; assists with water supply alerts. (Sample contact)',
        updatedAt: hoursAgo(14)
      },
      {
        id: 'res-105',
        name: 'Karthikeyan N',
        doorNo: '9B',
        street: 'Sulur Main Road',
        householdType: 'Owner',
        status: 'Active',
        role: 'Ward Representative',
        phone: '9842000107',
        altPhone: '',
        email: 'karthikeyan.n@example.com',
        familyCount: 3,
        vehicleNo: 'TN 37 JK 5580',
        bloodGroup: 'O-',
        occupation: 'Textile Unit Supervisor',
        notes: 'Point of contact for streetlight and drainage repairs. (Sample contact)',
        updatedAt: hoursAgo(22)
      },
      {
        id: 'res-106',
        name: 'Lakshmi Narayanan',
        doorNo: '7',
        street: 'Agraharam Lane',
        householdType: 'Senior Citizen',
        status: 'Active',
        role: 'Resident',
        phone: '9842000108',
        altPhone: '9842000109',
        email: '',
        familyCount: 2,
        vehicleNo: '',
        bloodGroup: 'A-',
        occupation: 'Retired Postal Officer',
        notes: 'Prefers phone calls between 9:00 AM and 7:00 PM. (Sample contact)',
        updatedAt: hoursAgo(30)
      },
      {
        id: 'res-107',
        name: 'Priya Dharshini S',
        doorNo: '31',
        street: 'Kaveri Nagar',
        householdType: 'Tenant',
        status: 'Active',
        role: 'Volunteer',
        phone: '9842000110',
        altPhone: '',
        email: 'priya.d@example.com',
        familyCount: 2,
        vehicleNo: 'TN 37 LM 6102',
        bloodGroup: 'B+',
        occupation: 'Staff Nurse',
        notes: 'First-aid volunteer available for neighborhood emergencies. (Sample contact)',
        updatedAt: hoursAgo(36)
      },
      {
        id: 'res-108',
        name: 'Muruganandham V',
        doorNo: '15',
        street: 'Palladam Road',
        householdType: 'Owner',
        status: 'Active',
        role: 'Street Coordinator',
        phone: '9842000111',
        altPhone: '',
        email: 'murugan.v@example.com',
        familyCount: 6,
        vehicleNo: 'TN 37 NP 7741',
        bloodGroup: 'O+',
        occupation: 'Dairy Farmer',
        notes: 'Palladam Road contact; coordinates tree-trimming drives. (Sample contact)',
        updatedAt: hoursAgo(44)
      },
      {
        id: 'res-109',
        name: 'Anitha Saravanan',
        doorNo: '22',
        street: 'Hill View Street',
        householdType: 'Family',
        status: 'Active',
        role: 'Resident',
        phone: '9842000112',
        altPhone: '',
        email: 'anitha.s@example.com',
        familyCount: 4,
        vehicleNo: 'TN 37 QR 8820',
        bloodGroup: 'A+',
        occupation: 'Boutique Owner',
        notes: 'Organizes women self-help group savings meetings. (Sample contact)',
        updatedAt: hoursAgo(56)
      },
      {
        id: 'res-110',
        name: 'Aravindhan S',
        doorNo: '5',
        street: 'Temple Road',
        householdType: 'Owner',
        status: 'Active',
        role: 'Volunteer',
        phone: '9842000113',
        altPhone: '',
        email: 'aravind.s@example.com',
        familyCount: 3,
        vehicleNo: 'TN 37 ST 9134',
        bloodGroup: 'B-',
        occupation: 'Electrical Contractor',
        notes: 'Helps verify solar streetlight status on Temple Road. (Sample contact)',
        updatedAt: hoursAgo(68)
      },
      {
        id: 'res-111',
        name: 'Divya Bharathi K',
        doorNo: '14C',
        street: 'Sulur Main Road',
        householdType: 'Tenant',
        status: 'Away',
        role: 'Resident',
        phone: '9842000114',
        altPhone: '',
        email: 'divya.b@example.com',
        familyCount: 2,
        vehicleNo: 'TN 37 UV 1923',
        bloodGroup: 'O+',
        occupation: 'College Lecturer',
        notes: 'Temporarily traveling; caretaker checks gate weekly. (Sample contact)',
        updatedAt: hoursAgo(90)
      },
      {
        id: 'res-112',
        name: 'Rajendran K',
        doorNo: '29',
        street: 'Palladam Road',
        householdType: 'Senior Citizen',
        status: 'Active',
        role: 'Resident',
        phone: '9842000115',
        altPhone: '9842000116',
        email: '',
        familyCount: 2,
        vehicleNo: '',
        bloodGroup: 'AB-',
        occupation: 'Retired Machinist',
        notes: 'Enjoys mentoring students in basic mechanics. (Sample contact)',
        updatedAt: hoursAgo(110)
      },
      {
        id: 'res-113',
        name: 'Nithya Prakash',
        doorNo: '36',
        street: 'Kaveri Nagar',
        householdType: 'Family',
        status: 'Active',
        role: 'Resident',
        phone: '9842000117',
        altPhone: '',
        email: 'nithya.p@example.com',
        familyCount: 4,
        vehicleNo: 'TN 37 WX 4512',
        bloodGroup: 'A+',
        occupation: 'Pharmacist',
        notes: 'Available to guide residents on evening pharmacy hours. (Sample contact)',
        updatedAt: hoursAgo(128)
      },
      {
        id: 'res-114',
        name: 'House Plot 11 (Vacant)',
        doorNo: '11',
        street: 'Hill View Street',
        householdType: 'Owner',
        status: 'Vacant',
        role: 'Resident',
        phone: '9842000118',
        altPhone: '',
        email: 'owner.plot11@example.com',
        familyCount: 0,
        vehicleNo: '',
        bloodGroup: '',
        occupation: 'Non-resident Owner',
        notes: 'Owner resides in Coimbatore city; call prior to maintenance access. (Sample contact)',
        updatedAt: hoursAgo(150)
      }
    ],
    services: [
      {
        id: 'srv-201',
        name: 'Sri Murugan Electricals',
        contactPerson: 'Arulmani S',
        category: 'Electrician',
        phone: '9842000201',
        street: 'Sulur Main Road',
        availability: 'On Call',
        hours: '8:00 AM – 8:30 PM',
        notes: 'House wiring, inverter setup, motor starters. (Sample listing)',
        updatedAt: hoursAgo(12)
      },
      {
        id: 'srv-202',
        name: 'Senjerimalai Plumbing Works',
        contactPerson: 'Velmurugan T',
        category: 'Plumber',
        phone: '9842000202',
        street: 'Temple Road',
        availability: 'On Call',
        hours: '7:30 AM – 8:00 PM',
        notes: 'Borewell lines, overhead tank cleaning, tap repairs. (Sample listing)',
        updatedAt: hoursAgo(18)
      },
      {
        id: 'srv-203',
        name: 'Kovai Care Pharmacy',
        contactPerson: 'Dr. Ramesh Babu (Ref.)',
        category: 'Medical & Pharmacy',
        phone: '9842000203',
        street: 'Sulur Main Road',
        availability: 'Daily',
        hours: '8:00 AM – 10:00 PM',
        notes: 'Essential medicines and blood pressure check. (Sample listing)',
        updatedAt: hoursAgo(26)
      },
      {
        id: 'srv-204',
        name: 'Annapoorna Provision Store',
        contactPerson: 'Shanmugam M',
        category: 'Grocery',
        phone: '9842000204',
        street: 'Agraharam Lane',
        availability: 'Daily',
        hours: '6:30 AM – 9:30 PM',
        notes: 'Groceries, rice bags, vegetables, and home delivery within village. (Sample listing)',
        updatedAt: hoursAgo(34)
      },
      {
        id: 'srv-205',
        name: 'Hill Breeze Water Supply',
        contactPerson: 'Sivakumar R',
        category: 'Water Supplier',
        phone: '9842000205',
        street: 'Palladam Road',
        availability: 'Daily',
        hours: '6:00 AM – 6:00 PM',
        notes: '20L drinking water cans and tractor tanker booking. (Sample listing)',
        updatedAt: hoursAgo(42)
      },
      {
        id: 'srv-206',
        name: 'Sakthi Auto & Cab Point',
        contactPerson: 'Manikandan K',
        category: 'Transport',
        phone: '9842000206',
        street: 'Sulur Main Road',
        availability: '24×7',
        hours: '24 hours (pre-book night trips)',
        notes: 'Drops to Sulur, Palladam, Coimbatore Airport, and Railway Junction. (Sample listing)',
        updatedAt: hoursAgo(60)
      },
      {
        id: 'srv-207',
        name: 'Green Valley Fresh Dairy',
        contactPerson: 'Selvi M',
        category: 'Milk & Dairy',
        phone: '9842000207',
        street: 'Kaveri Nagar',
        availability: 'Daily',
        hours: '5:30 AM – 9:30 AM, 5:00 PM – 7:30 PM',
        notes: 'Farm-fresh cow milk and curd doorstep delivery. (Sample listing)',
        updatedAt: hoursAgo(75)
      },
      {
        id: 'srv-208',
        name: 'Kalaimagal Tuition Centre',
        contactPerson: 'Revathi N',
        category: 'Education',
        phone: '9842000208',
        street: 'Hill View Street',
        availability: 'Weekdays',
        hours: '5:00 PM – 7:30 PM',
        notes: 'Classes 6 to 10 (Maths, Science, Tamil, English). (Sample listing)',
        updatedAt: hoursAgo(96)
      }
    ],
    emergency: [
      {
        id: 'emg-301',
        name: 'National Emergency Response',
        category: 'Emergency',
        number: '112',
        priority: 'Critical',
        availability: '24×7',
        address: 'India-wide integrated emergency dispatch',
        notes: 'Single helpline for police, fire, and medical emergencies.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-302',
        name: 'Ambulance & Medical Rescue',
        category: 'Medical',
        number: '108',
        priority: 'Critical',
        availability: '24×7',
        address: 'Nearest dispatch serving Senjerimalai / Sulur',
        notes: 'Free emergency ambulance service across Tamil Nadu.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-303',
        name: 'Police Control Room',
        category: 'Police',
        number: '100',
        priority: 'Critical',
        availability: '24×7',
        address: 'Coimbatore District Police',
        notes: 'Direct police helpline. Update below with local station landline.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-304',
        name: 'Fire & Rescue Service',
        category: 'Fire',
        number: '101',
        priority: 'Critical',
        availability: '24×7',
        address: 'Nearest Fire Station (Sulur / Palladam)',
        notes: 'Report fire, gas leaks, or rescue situations immediately.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-305',
        name: 'Women Helpline',
        category: 'Helpline',
        number: '181',
        priority: 'High',
        availability: '24×7',
        address: 'Tamil Nadu Women Helpline',
        notes: 'Confidential support and immediate safety assistance.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-306',
        name: 'Childline India',
        category: 'Helpline',
        number: '1098',
        priority: 'High',
        availability: '24×7',
        address: 'National Child Protection Helpline',
        notes: 'Free emergency phone service for children needing aid.',
        updatedAt: hoursAgo(4)
      },
      {
        id: 'emg-307',
        name: 'TANGEDCO Electricity Complaint',
        category: 'Utility',
        number: '9498794987',
        priority: 'High',
        availability: '24×7',
        address: 'Senjerimalai / Sulur EB Feeder (verify locally)',
        notes: 'Common Tamil Nadu electricity complaint number; keep consumer no. ready.',
        updatedAt: hoursAgo(24)
      },
      {
        id: 'emg-308',
        name: 'Senjerimalai Panchayat Office',
        category: 'Civic',
        number: '0422-0000100',
        priority: 'Normal',
        availability: 'Mon–Sat, 10 AM – 5 PM',
        address: 'Main Village Road, Senjerimalai 641665',
        notes: 'Placeholder number — replace with verified local Panchayat office landline.',
        updatedAt: hoursAgo(48)
      }
    ]
  };
})(window);
