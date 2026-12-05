// Pre-loaded master lists for Lusail International Circuit.
// Managed in Tab 2 (Backend Lists & Locations) by authorized staff.

export const DEFAULT_BUILDINGS = [
  'Academy Building',
  'Accreditation Center',
  'Admin Building',
  'Commentary Building',
  'External',
  'Fanzone',
  'Fuel Station',
  'Gates',
  'Grandstand',
  'Karting Area',
  'Lusail Hill',
  'Majlis Building',
  'Media Center',
  'Medical Center',
  'Paddock',
  'Parking Areas',
  'Pit Building',
  'Pit Garage',
  'Pump Room',
  'Race Control Tower',
  'Security Building',
  'Staff Accommodation',
  'Substations',
  'Support Paddock',
  'Team Hospitality',
  'Toilets',
  'Tunnels',
  'TV Compound',
  'VVIP Building',
  'VVIP External Area',
  'Welcome Center',
  'Workshop Building',
];

export const DEFAULT_FLOORS = [
  'N/A (External / Single Level)',
  'GF (Ground Floor)',
  'FF (First Floor)',
  'SF (Second Floor)',
  'TF (Third Floor)',
  'Terrace / Roof',
  'Basement',
];

export const DEFAULT_LOCATIONS = [
  'Accreditation Parking',
  'Entrance',
  'Entrance Canopy',
  'External',
  'Garage (1 to 50)',
  'Gate (Main, North, South, East, West)',
  'Laydown Area',
  'Lift',
  'Lounge (A, B, C, D / 1, 2, 3, 4)',
  'Marshal',
  'Paddock Bridge',
  'Pitlane Entrance',
  'Premier Hospitality',
  'Pump Room',
  'Race Track',
  'Reception Desk',
  'Service Road',
  'Spiral',
  'Staff Catering',
  'Toilets / Lavatory (Male, Female, Accessible)',
  'Tent',
  'Ticket Booth',
  'Tunnel (1 to 6)',
  'Turn',
  'Villa (1 to 16)',
  'Workshop',
];

export const DEFAULT_SCOPES = [
  'Carpentry',
  'Civil',
  'Electrical',
  'Fabrication',
  'HVAC',
  'Landscape',
  'Mechanical',
  'Plumbing',
];

export const DEFAULT_OWNERS = [
  'Operations',
  'Accreditation',
  'FRT',
  'Fleet & Mobility',
  'HSE',
  'Logistics & CLW',
  'Store & Warehouse',
  'Events Delivery',
  'External',
  'Aspire Overlay',
  'MFMS / ASFM',
  'MSY',
  'Marcomm',
  'Project Team',
  'Ashghal',
  'GET / FDP / tilke',
  'ICT',
];

export const DEFAULT_ROOT_CAUSES = [
  'Normal Wear & Tear',
  'Repeated Item Failure',
  'Structural Issue',
  'Design Flaw',
];

export const DEFAULT_WORKSHOPS = Array.from(
  { length: 10 },
  (_, i) => `Workshop ${i + 1}`
);

export const DEFAULT_SUB_LOCATIONS = [
  'Toilet - Male',
  'Toilet - Female',
  'Toilet - Accessible',
  'Toilet - Marshal',
  'Kitchen',
  'Corridor',
  'Reception',
  'Switch Room',
  'Mechanical Room',
  'Meeting Room',
  'Office',
  'Store',
  'Entrance',
  'External',
];

export const DEFAULT_ITEMS = [
  'Health Faucet',
  'Washbasin',
  'WC / Commode',
  'Urinal',
  'Tap / Mixer',
  'Floor Tile',
  'Wall Tile',
  'Ceiling',
  'Door / Lock',
  'Light Fitting',
  'Power Socket',
  'Switch / DB',
  'AC / Diffuser',
  'Exhaust Fan',
  'Drain / Pipe',
];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const STATUSES = ['Open', 'In Progress', 'Pending Verification', 'Verified & Closed'];

export const TASK_CATEGORIES = ['CM', 'General Requirement', 'Event Delivery'];

// Which owner teams count as the "FRT" / "MFMS / ASFM" resolved buckets.
export const FRT_OWNER = 'FRT';
export const MFMS_OWNER = 'MFMS / ASFM';

export const MASTER_LIST_KEYS = {
  buildings: DEFAULT_BUILDINGS,
  floors: DEFAULT_FLOORS,
  locations: DEFAULT_LOCATIONS,
  scopes: DEFAULT_SCOPES,
  owners: DEFAULT_OWNERS,
  rootCauses: DEFAULT_ROOT_CAUSES,
  workshops: DEFAULT_WORKSHOPS,
  subLocations: DEFAULT_SUB_LOCATIONS,
  items: DEFAULT_ITEMS,
};

export const MASTER_LIST_LABELS = {
  buildings: 'Building / Area',
  floors: 'Floor / Level',
  locations: 'Location',
  scopes: 'Scope',
  owners: 'Owner (Responsible / Resolved Team)',
  rootCauses: 'Root Cause',
  workshops: 'Workshop Units',
  subLocations: 'Sub-Location / Room',
  items: 'Item / Fixture',
};
