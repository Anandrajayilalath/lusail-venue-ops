// Supabase persistence for staff accounts, module visibility, building
// mappings and the communication log.

import { supabase } from '@/services/supabaseClient';

export const STAFF_TEAMS = [
  'Operations',
  'FRT',
  'MFMS / ASFM',
  'Events Delivery',
  'HSE',
  'ICT',
  'Security',
  'Marcomm',
];

export const STAFF_ROLES = ['Head of Department', 'Admin', 'Supervisor', 'Technician'];

// Roles allowed to manage staff accounts and verify/close tickets.
export const MANAGER_ROLES = ['Head of Department', 'Supervisor'];

// Accepted corporate email domains for internal sign-in.
export const CORPORATE_DOMAINS = ['lcsc.qa', 'circuitlosail.com'];

export function isCorporateEmail(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase();
  return CORPORATE_DOMAINS.includes(domain);
}

// Default roster loaded once when the staff table is empty (PIN 1234 for all).
export const DEFAULT_STAFF_ROSTER = [
  { fullName: 'Syed Rashed Manzur', email: 'r.manzur@lcsc.qa', role: 'Head of Department', team: 'Operations' },
  { fullName: 'Anand Amirtharaj', email: 'anand.amirtharaj@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Haseeb Ali Muhammad Naveed', email: 'Haseeb.Ali@lcsc.qa', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Mohamed Fakhraldeen Hashim Sinada', email: 'Mohamed.Sinada@lcsc.qa', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Nagur Shaik', email: 'nagur.shaik@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'MD Khaja Ahmed Bilal Mohiuddin', email: 'm.bilal@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Abid Khan', email: 'abid.khan@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Hifsurahman Thazhisseri', email: 'hifsu.rahman@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Jega Theesh Waran Veera paththiran', email: 'veerapaththiran.j@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Sajeewa Pradeep Kumara Iduruwa', email: 'sajeewa.pradeep@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Niraj Dubey', email: 'niraj.dubey@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Sukhwinder Singh', email: 'sukhwinder.singh@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Osama Khaled', email: 'osama.khaled@circuitlosail.com', role: 'Technician', team: 'Operations' },
  { fullName: 'Sabu KS', email: 'sabu.ks@circuitlosail.com', role: 'Technician', team: 'Operations' },
];

export const MODULE_KEYS = ['issues', 'layout', 'ppm', 'events', 'comms'];

export const MODULE_LABELS = {
  issues: 'Issues & Observations',
  layout: 'Venue Layout Map',
  ppm: 'PPM & Inspections',
  events: 'Event Timelines',
  comms: 'Communication Log',
};

export const CONTACT_DEPTS = [
  'Events Delivery',
  'Aspire Overlay',
  'Security',
  'HSE',
  'Marcomm',
  'FIA/Dorna',
  'MFMS / ASFM',
  'FRT',
  'Operations',
  'ICT',
];

export const COMM_CHANNELS = ['Radio', 'WhatsApp', 'Email', 'Face-to-Face', 'Phone Call'];
export const COMM_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const COMM_STATUSES = ['Open', 'In Progress', 'Pending Reply', 'Resolved'];

export const FOLLOW_UP_STATUSES = [
  'Resolved / Closed',
  'Pending Reply',
  'Action Required',
];

export const CUSTODY_CATEGORIES = [
  'Tool',
  'Radio / Comms',
  'Vehicle / Buggy',
  'Key / Access',
  'PPE / Equipment',
];

// Pre-configured Lusail Building → valid Location mappings (editable by Admin).
export const DEFAULT_BUILDING_LOCATIONS = {
  'Team Hospitality': ['Villa', 'Lounge', 'Lift', 'Toilets / Lavatory', 'Entrance', 'External'],
  'Pit Building': ['Garage', 'Lounge', 'Lift', 'Toilets / Lavatory', 'Entrance', 'External'],
  'Pit Garage': ['Garage', 'Laydown Area', 'Entrance', 'External'],
  Tunnels: ['Tunnel'],
  Fanzone: ['Tent', 'Toilets / Lavatory', 'Laydown Area', 'Entrance', 'External'],
};

function throwIfError(error) {
  if (error) throw error;
}

// ---------- staff accounts ----------

function mapStaff(row) {
  return {
    id: row.staff_id,
    fullName: row.full_name || '',
    email: row.email || '',
    passwordPin: row.password_pin || '1234',
    team: row.team || 'Operations',
    role: STAFF_ROLES.includes(row.role) ? row.role : 'Technician',
    active: row.active !== false,
  };
}

export async function getStaffAccounts() {
  const { data, error } = await supabase
    .from('staff_accounts')
    .select('*')
    .order('staff_id', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapStaff);
}

export async function createStaffAccount(payload) {
  const { data, error } = await supabase
    .from('staff_accounts')
    .insert({
      full_name: String(payload.fullName || 'Unnamed Staff').trim(),
      email: String(payload.email || '').trim().toLowerCase(),
      password_pin: String(payload.passwordPin || '1234').trim(),
      team: payload.team || 'Operations',
      role: STAFF_ROLES.includes(payload.role) ? payload.role : 'Technician',
      active: payload.active ?? true,
    })
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapStaff(data) : null;
}

export async function updateStaffAccount(id, patch) {
  const row = {};
  if (patch.fullName !== undefined) row.full_name = String(patch.fullName || 'Unnamed Staff').trim();
  if (patch.email !== undefined) row.email = String(patch.email || '').trim().toLowerCase();
  if (patch.passwordPin !== undefined) row.password_pin = String(patch.passwordPin || '1234').trim();
  if (patch.team !== undefined) row.team = patch.team || 'Operations';
  if (patch.role !== undefined) row.role = STAFF_ROLES.includes(patch.role) ? patch.role : 'Technician';
  if (patch.active !== undefined) row.active = patch.active;
  const { data, error } = await supabase
    .from('staff_accounts')
    .update(row)
    .eq('staff_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapStaff(data) : null;
}

export async function deleteStaffAccount(id) {
  const { error } = await supabase.from('staff_accounts').delete().eq('staff_id', id);
  throwIfError(error);
}

// ---------- module visibility (app_settings jsonb) ----------

export async function getModuleVisibility() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_value')
    .eq('setting_key', 'module_visibility')
    .maybeSingle();
  throwIfError(error);
  return { ...defaultVisibility(), ...(data?.setting_value || {}) };
}

function defaultVisibility() {
  return Object.fromEntries(MODULE_KEYS.map((k) => [k, true]));
}

export async function saveModuleVisibility(visibility) {
  const { error } = await supabase
    .from('app_settings')
    .upsert(
      { setting_key: 'module_visibility', setting_value: visibility, updated_at: new Date().toISOString() },
      { onConflict: 'setting_key' }
    );
  throwIfError(error);
  return visibility;
}

// ---------- building → location mappings (app_settings jsonb) ----------

export async function getBuildingLocations() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_value')
    .eq('setting_key', 'building_locations')
    .maybeSingle();
  throwIfError(error);
  return { ...DEFAULT_BUILDING_LOCATIONS, ...(data?.setting_value || {}) };
}

export async function saveBuildingLocations(map) {
  const { error } = await supabase
    .from('app_settings')
    .upsert(
      { setting_key: 'building_locations', setting_value: map, updated_at: new Date().toISOString() },
      { onConflict: 'setting_key' }
    );
  throwIfError(error);
  return map;
}

// ---------- communication log ----------

function mapLog(row) {
  return {
    id: row.log_id,
    refNo: row.ref_no || `COM-${row.log_id}`,
    dateTime: row.date_time || row.created_at,
    requesterName: row.requester_name || row.our_staff_name || '',
    requesterDivision: row.requester_division || row.our_team || '',
    direction: row.direction || 'Incoming',
    ourStaffName: row.our_staff_name || '',
    ourTeam: row.our_team || '',
    contactedName: row.contacted_name || '',
    contactedDept: row.contacted_dept || '',
    channel: row.channel || 'Phone Call',
    building: row.building || '',
    location: row.location || '',
    eventActivity: row.event_activity || '',
    linkedTicketId: row.linked_ticket_id || '',
    priority: row.priority || 'Medium',
    description: row.description || row.summary || '',
    summary: row.summary || row.description || '',
    assignedTo: row.assigned_to || '',
    status: row.status || (row.follow_up_status === 'Resolved / Closed' ? 'Resolved' : row.follow_up_status === 'Pending Reply' ? 'Pending Reply' : 'Open'),
    followUpStatus: row.follow_up_status || 'Pending Reply',
    completedTime: row.completed_time || null,
    notes: row.notes || row.latest_result || '',
    latestResult: row.latest_result || row.notes || '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toLogRow(entry) {
  const row = {};
  if (entry.refNo !== undefined) row.ref_no = entry.refNo || null;
  if (entry.dateTime !== undefined) row.date_time = entry.dateTime || null;
  if (entry.requesterName !== undefined) row.requester_name = entry.requesterName || null;
  if (entry.requesterDivision !== undefined) row.requester_division = entry.requesterDivision || null;
  if (entry.direction !== undefined) row.direction = entry.direction;
  if (entry.ourStaffName !== undefined) row.our_staff_name = entry.ourStaffName;
  if (entry.ourTeam !== undefined) row.our_team = entry.ourTeam;
  if (entry.contactedName !== undefined) row.contacted_name = entry.contactedName;
  if (entry.contactedDept !== undefined) row.contacted_dept = entry.contactedDept;
  if (entry.channel !== undefined) row.channel = entry.channel;
  if (entry.building !== undefined) row.building = entry.building || null;
  if (entry.location !== undefined) row.location = entry.location || null;
  if (entry.eventActivity !== undefined) row.event_activity = entry.eventActivity || null;
  if (entry.linkedTicketId !== undefined) row.linked_ticket_id = entry.linkedTicketId || null;
  if (entry.priority !== undefined) row.priority = entry.priority || 'Medium';
  if (entry.description !== undefined) row.description = entry.description || null;
  if (entry.assignedTo !== undefined) row.assigned_to = entry.assignedTo || null;
  if (entry.status !== undefined) row.status = entry.status || 'Open';
  if (entry.completedTime !== undefined) row.completed_time = entry.completedTime || null;
  if (entry.notes !== undefined) row.notes = entry.notes || null;
  if (entry.tags !== undefined) row.tags = entry.tags;
  if (entry.summary !== undefined) row.summary = entry.summary;
  if (entry.latestResult !== undefined) row.latest_result = entry.latestResult || null;
  if (entry.followUpStatus !== undefined) row.follow_up_status = entry.followUpStatus;
  return row;
}

export async function getCommLog() {
  const { data, error } = await supabase
    .from('comm_log')
    .select('*')
    .order('created_at', { ascending: false });
  throwIfError(error);
  return (data || []).map(mapLog);
}

export async function createCommLog(payload) {
  const { data, error } = await supabase
    .from('comm_log')
    .insert(toLogRow(payload))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapLog(data) : null;
}

export async function updateCommLog(id, patch) {
  const row = { ...toLogRow(patch), updated_at: new Date().toISOString() };
  const { data, error } = await supabase
    .from('comm_log')
    .update(row)
    .eq('log_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapLog(data) : null;
}

export async function deleteCommLog(id) {
  const { error } = await supabase.from('comm_log').delete().eq('log_id', id);
  throwIfError(error);
}

function mapCustodyItem(row) {
  return {
    id: row.id,
    assetCode: row.asset_code || '',
    itemName: row.item_name || '',
    category: row.category || 'Tool',
    serialNo: row.serial_no || '',
    currentHolder: row.current_holder || '',
    issuedBy: row.issued_by || '',
    givenDate: row.given_date || '',
    pendingTransferTo: row.pending_transfer_to || '',
    conditionNotes: row.condition_notes || '',
    status: row.status || 'Returned to Store',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCustodyLog(row) {
  return {
    id: row.id,
    assetId: row.asset_id,
    assetCode: row.asset_code || '',
    itemName: row.item_name || '',
    fromStaff: row.from_staff || '',
    toStaff: row.to_staff || '',
    givenDate: row.given_date || '',
    returnedDate: row.returned_date || '',
    conditionNotes: row.condition_notes || '',
    actionType: row.action_type || '',
    createdAt: row.created_at,
  };
}

export async function getCustodyItems() {
  const { data, error } = await supabase
    .from('staff_custody_items')
    .select('*')
    .order('asset_code', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapCustodyItem);
}

export async function createCustodyItem(payload) {
  const { data, error } = await supabase
    .from('staff_custody_items')
    .insert({
      asset_code: String(payload.assetCode || '').trim(),
      item_name: String(payload.itemName || '').trim(),
      category: payload.category,
      serial_no: payload.serialNo || null,
      current_holder: payload.currentHolder || null,
      issued_by: payload.issuedBy || null,
      given_date: payload.givenDate || new Date().toISOString().slice(0, 10),
      pending_transfer_to: payload.pendingTransferTo || null,
      condition_notes: payload.conditionNotes || null,
      status: payload.status || 'Returned to Store',
    })
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapCustodyItem(data) : null;
}

export async function updateCustodyItem(id, patch) {
  const row = {};
  const fields = {
    assetCode: 'asset_code', itemName: 'item_name', category: 'category', serialNo: 'serial_no',
    currentHolder: 'current_holder', issuedBy: 'issued_by', givenDate: 'given_date',
    pendingTransferTo: 'pending_transfer_to', conditionNotes: 'condition_notes', status: 'status',
  };
  Object.entries(fields).forEach(([key, column]) => {
    if (patch[key] !== undefined) row[column] = patch[key] || null;
  });
  row.updated_at = new Date().toISOString();
  const { data, error } = await supabase.from('staff_custody_items').update(row).eq('id', id).select('*').maybeSingle();
  throwIfError(error);
  return data ? mapCustodyItem(data) : null;
}

export async function deleteCustodyItem(id) {
  const { error } = await supabase.from('staff_custody_items').delete().eq('id', id);
  throwIfError(error);
}

export async function getCustodyLogs() {
  const { data, error } = await supabase
    .from('staff_custody_logs')
    .select('*')
    .order('created_at', { ascending: false });
  throwIfError(error);
  return (data || []).map(mapCustodyLog);
}

export async function createCustodyLog(payload) {
  const { data, error } = await supabase.from('staff_custody_logs').insert({
    asset_id: payload.assetId || null,
    asset_code: payload.assetCode || '',
    item_name: payload.itemName || '',
    from_staff: payload.fromStaff || null,
    to_staff: payload.toStaff || null,
    given_date: payload.givenDate || null,
    returned_date: payload.returnedDate || null,
    condition_notes: payload.conditionNotes || null,
    action_type: payload.actionType || 'Issued',
  }).select('*').maybeSingle();
  throwIfError(error);
  return data ? mapCustodyLog(data) : null;
}
