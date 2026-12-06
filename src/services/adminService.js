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

export const STAFF_ROLES = ['Head', 'Admin', 'Supervisor', 'Technician'];

// Roles allowed to manage staff accounts and verify/close tickets.
export const MANAGER_ROLES = ['Head', 'Supervisor'];

// Accepted corporate email domains for internal sign-in.
export const CORPORATE_DOMAINS = ['lcsc.qa', 'circuitlosail.com'];

export function isCorporateEmail(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase();
  return CORPORATE_DOMAINS.includes(domain);
}

// Default roster loaded once when the staff table is empty (PIN 1234 for all).
export const DEFAULT_STAFF_ROSTER = [
  { fullName: 'Syed Rashed Manzur', email: 'r.manzur@lcsc.qa', role: 'Head', team: 'Operations' },
  { fullName: 'Anand Amirtharaj', email: 'anand.amirtharaj@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Haseeb Ali', email: 'Haseeb.Ali@lcsc.qa', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Mohamed Sinada', email: 'Mohamed.Sinada@lcsc.qa', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Nagur Shaik', email: 'nagur.shaik@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'M. Bilal', email: 'm.bilal@circuitlosail.com', role: 'Supervisor', team: 'Operations' },
  { fullName: 'Abid', email: 'abid@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Hifsu', email: 'hifsu@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Jagan', email: 'jagan@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Sajeeva', email: 'sajeeva@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Niraj', email: 'niraj@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Sukhwinder', email: 'sukhwinder@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Osama', email: 'osama@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
  { fullName: 'Sabu', email: 'sabu@circuitlosail.com', role: 'Technician', team: 'MFMS / ASFM' },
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

export const COMM_CHANNELS = [
  'Phone Call',
  'WhatsApp',
  'Email',
  'Radio',
  'In-Person / Meeting',
];

export const FOLLOW_UP_STATUSES = [
  'Resolved / Closed',
  'Pending Reply',
  'Action Required',
];

// Pre-configured Lusail Building → valid Location mappings (editable by Admin).
export const DEFAULT_BUILDING_LOCATIONS = {
  'Team Hospitality': ['Villa (01 to 16)', 'Lounge (A, B, C, D / 1, 2, 3, 4)', 'Lift', 'Toilets / Lavatory', 'Entrance', 'External'],
  'Pit Building': ['Garage (1 to 50)', 'Lounge (A, B, C, D / 1, 2, 3, 4)', 'Lift', 'Toilets / Lavatory', 'Entrance', 'External'],
  'Pit Garage': ['Garage (1 to 50)', 'Laydown Area', 'Entrance', 'External'],
  Tunnels: ['Tunnel (1 to 6)'],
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
    direction: row.direction,
    ourStaffName: row.our_staff_name,
    ourTeam: row.our_team,
    contactedName: row.contacted_name,
    contactedDept: row.contacted_dept,
    channel: row.channel,
    building: row.building || '',
    linkedTicketId: row.linked_ticket_id || '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    summary: row.summary,
    latestResult: row.latest_result || '',
    followUpStatus: row.follow_up_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toLogRow(entry) {
  const row = {};
  if (entry.direction !== undefined) row.direction = entry.direction;
  if (entry.ourStaffName !== undefined) row.our_staff_name = entry.ourStaffName;
  if (entry.ourTeam !== undefined) row.our_team = entry.ourTeam;
  if (entry.contactedName !== undefined) row.contacted_name = entry.contactedName;
  if (entry.contactedDept !== undefined) row.contacted_dept = entry.contactedDept;
  if (entry.channel !== undefined) row.channel = entry.channel;
  if (entry.building !== undefined) row.building = entry.building || null;
  if (entry.linkedTicketId !== undefined) row.linked_ticket_id = entry.linkedTicketId || null;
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
