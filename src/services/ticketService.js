// Supabase persistence layer for tickets, master lists, contacts, and settings.
// The UI uses the same methods regardless of where the data is stored.

import { supabase } from '@/services/supabaseClient';
import {
  DEFAULT_BUILDINGS,
  DEFAULT_FLOORS,
  DEFAULT_LOCATIONS,
  DEFAULT_SCOPES,
  DEFAULT_OWNERS,
  DEFAULT_ROOT_CAUSES,
  DEFAULT_WORKSHOPS,
  DEFAULT_SUB_LOCATIONS,
  DEFAULT_ITEMS,
} from '@/data/masterLists';
import { DEFAULT_SETTINGS } from '@/types';
import { DEFAULT_LAYOUT } from '@/data/layoutZones';

const seedLists = {
  buildings: [...DEFAULT_BUILDINGS],
  floors: [...DEFAULT_FLOORS],
  locations: [...DEFAULT_LOCATIONS],
  scopes: [...DEFAULT_SCOPES],
  owners: [...DEFAULT_OWNERS],
  rootCauses: [...DEFAULT_ROOT_CAUSES],
  workshops: [...DEFAULT_WORKSHOPS],
  subLocations: [...DEFAULT_SUB_LOCATIONS],
  items: [...DEFAULT_ITEMS],
};

const settingKeys = {
  staffPin: 'staff_pin',
  privateMode: 'private_mode',
  orgName: 'org_name',
  venueName: 'venue_name',
  autoEmails: 'auto_emails',
};

function throwIfError(error) {
  if (error) throw error;
}

function photoFromHistoryEntry(entry) {
  const directPhoto = [
    entry?.closed_photo,
    entry?.closedPhoto,
    entry?.after_photo,
    entry?.afterPhoto,
    entry?.resolution_photo,
    entry?.resolutionPhoto,
    entry?.resolved_photo,
    entry?.resolvedPhoto,
    entry?.photo_url,
    entry?.photoUrl,
    entry?.photo,
  ].find((value) => typeof value === 'string' && value.trim());
  if (directPhoto) return directPhoto;
  const note = typeof entry?.notes === 'string' ? entry.notes : '';
  return note.match(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/i)?.[0] || null;
}

function historyPhotoSource(row, historyEntries = []) {
  const entries = [
    ...(Array.isArray(row?.work_history) ? row.work_history : []),
    ...historyEntries,
  ];
  return entries.map(photoFromHistoryEntry).find(Boolean) || null;
}

function mapIssue(row, historyEntries = []) {
  const taskCategory = row.task_category || row.category || 'CM';
  const historyPhoto = historyPhotoSource(row, historyEntries);
  const closedPhoto = row.closed_photo || row.after_photo || row.resolution_photo || row.closedPhoto || historyPhoto;
  return {
    id: row.ticket_id || `LIC-${row.ticket_number || ''}`,
    building: row.building || '',
    floor: row.floor || '',
    location: row.location || '',
    subLocation: row.sub_location || '',
    unitNumber: row.unit_number || '',
    itemName: row.item_name || '',
    scope: row.scope || '',
    rootCause: row.root_cause || '',
    description: row.description || '',
    priority: row.priority || 'Medium',
    essential: row.essential === true,
    assignedOwner: row.assigned_owner || '',
    concernedName: row.concerned_name || '',
    concernedEmail: row.concerned_email || '',
    concernedWhatsapp: row.concerned_whatsapp || '',
    category: row.category || taskCategory,
    taskCategory,
    assignedTech: row.assigned_tech || '',
    status: row.status || 'Open',
    createdAt: row.created_at || null,
    resolvedByOwner: row.resolved_by_owner || null,
    resolvedByStaff: row.resolved_by_staff || null,
    resolutionNotes: row.resolution_notes || '',
    resolvedAt: row.resolved_at || null,
    workHistory: Array.isArray(row.work_history) ? row.work_history : [],
    mapX: row.map_x === null || row.map_x === undefined ? null : Number(row.map_x),
    mapY: row.map_y === null || row.map_y === undefined ? null : Number(row.map_y),
    mapBuilding: row.map_building || null,
    issuePhotoUrl: null,
    resolvedPhotoUrl: null,
    closedPhotoUrl: null,
    closedPhoto,
  };
}

async function signedPhotoUrl(path) {
  if (!path) return null;
  if (/^(https?:|data:|blob:)/i.test(String(path))) return String(path);
  const { data, error } = await supabase.storage
    .from('ticket-photos')
    .createSignedUrl(path, 60 * 60);
  if (error) {
    console.error('Could not create ticket photo URL', error);
    return null;
  }
  return data?.signedUrl || null;
}

async function mapIssueWithPhotos(row, historyEntries = []) {
  const issue = mapIssue(row, historyEntries);
  const closedPhoto = row.resolved_photo_path || issue.closedPhoto || historyPhotoSource(row, historyEntries);
  const [issuePhotoUrl, resolvedPhotoUrl] = await Promise.all([
    signedPhotoUrl(row.issue_photo_path),
    signedPhotoUrl(closedPhoto),
  ]);
  return { ...issue, issuePhotoUrl, resolvedPhotoUrl, closedPhotoUrl: resolvedPhotoUrl };
}

function toIssueRow(payload, { insert = false } = {}) {
  const row = {};
  if (insert || payload.building !== undefined) row.building = payload.building || 'Other';
  if (insert || payload.floor !== undefined) row.floor = payload.floor || 'N/A';
  if (insert || payload.location !== undefined) row.location = payload.location || 'Other';
  if (payload.subLocation !== undefined) row.sub_location = payload.subLocation || null;
  if (payload.unitNumber !== undefined) row.unit_number = payload.unitNumber || null;
  if (payload.itemName !== undefined) row.item_name = payload.itemName || null;
  if (insert || payload.scope !== undefined) row.scope = payload.scope || 'General';
  if (payload.rootCause !== undefined) row.root_cause = payload.rootCause || null;
  if (insert || payload.description !== undefined) row.description = payload.description || 'Issue registered without description';
  if (insert || payload.priority !== undefined) row.priority = payload.priority || 'Medium';
  if (insert || payload.essential !== undefined) row.essential = payload.essential === true;
  if (insert || payload.assignedOwner !== undefined) row.assigned_owner = payload.assignedOwner || 'Operations';
  if (payload.taskCategory !== undefined || payload.category !== undefined || insert) {
    const category = payload.taskCategory || payload.category || 'CM';
    row.task_category = category;
    row.category = payload.category || category;
  }
  if (payload.workHistory !== undefined) row.work_history = Array.isArray(payload.workHistory) ? payload.workHistory : [];
  if (payload.assignedTech !== undefined) row.assigned_tech = payload.assignedTech || null;
  if (payload.concernedName !== undefined) row.concerned_name = payload.concernedName || null;
  if (payload.concernedEmail !== undefined) row.concerned_email = payload.concernedEmail || null;
  if (payload.concernedWhatsapp !== undefined) row.concerned_whatsapp = payload.concernedWhatsapp || null;
  if (insert || payload.status !== undefined) row.status = payload.status || 'Open';
  if (payload.resolvedByOwner !== undefined) row.resolved_by_owner = payload.resolvedByOwner || null;
  if (payload.resolvedByStaff !== undefined) row.resolved_by_staff = payload.resolvedByStaff || null;
  if (payload.resolvedPhotoPath !== undefined) {
    row.resolved_photo_path = payload.resolvedPhotoPath || null;
    row.closed_photo = payload.resolvedPhotoPath || null;
  }
  if (payload.closedPhoto !== undefined) row.closed_photo = payload.closedPhoto || null;
  if (payload.closed_photo !== undefined) row.closed_photo = payload.closed_photo || null;
  if (payload.issuePhotoPath !== undefined) row.issue_photo_path = payload.issuePhotoPath || null;
  if (payload.resolutionNotes !== undefined) row.resolution_notes = payload.resolutionNotes || null;
  if (payload.resolvedAt !== undefined) row.resolved_at = payload.resolvedAt || null;
  if (payload.mapX !== undefined) row.map_x = payload.mapX;
  if (payload.mapY !== undefined) row.map_y = payload.mapY;
  if (payload.mapBuilding !== undefined) row.map_building = payload.mapBuilding || null;
  return row;
}

async function uploadPhotoForIssue(ticketId, photoType, blob) {
  const path = `tickets/${ticketId}/${photoType}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from('ticket-photos')
    .upload(path, blob, {
      cacheControl: '3600',
      contentType: 'image/jpeg',
      upsert: true,
    });
  throwIfError(uploadError);

  const column = photoType === 'issue' ? 'issue_photo_path' : 'resolved_photo_path';
  const updatePayload =
    photoType === 'issue'
      ? { issue_photo_path: path }
      : { resolved_photo_path: path, closed_photo: path };
  const { error: updateError } = await supabase
    .from('issues')
    .update({ ...updatePayload, updated_at: new Date().toISOString() })
    .eq('ticket_id', ticketId);
  throwIfError(updateError);
}

async function getIssueRow(id) {
  const { data, error } = await supabase
    .from('issues')
    .select('*')
    .eq('ticket_id', id)
    .maybeSingle();
  throwIfError(error);
  return data;
}

async function getWorkHistoryRows(ticketId) {
  let query = supabase.from('work_history').select('*');
  if (ticketId) query = query.eq('ticket_id', ticketId);
  const { data, error } = await query.order('created_at', { ascending: false });
  throwIfError(error);
  return data || [];
}

async function getSettingRows() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_key, setting_value, auto_email_enabled, ohd_email');
  throwIfError(error);
  return data || [];
}

async function upsertSetting(settingKey, settingValue) {
  const row = {
    setting_key: settingKey,
    setting_value: settingValue,
    updated_at: new Date().toISOString(),
  };
  if (settingKey === settingKeys.autoEmails) {
    row.auto_email_enabled = settingValue?.enabled === true;
    row.ohd_email = settingValue?.recipients?.[0] || 'OP.helpdesk@lcsc.qa';
  }
  const { error } = await supabase.from('app_settings').upsert(row, { onConflict: 'setting_key' });
  throwIfError(error);
}

// ---------- settings ----------

export async function getSettings() {
  const rows = await getSettingRows();
  const values = Object.fromEntries(
    rows.map((row) => [row.setting_key, row.setting_value])
  );
  return {
    ...DEFAULT_SETTINGS,
    staffPin: values.staff_pin ?? DEFAULT_SETTINGS.staffPin,
    privateMode: values.private_mode ?? DEFAULT_SETTINGS.privateMode,
    orgName: values.org_name ?? DEFAULT_SETTINGS.orgName,
    venueName: values.venue_name ?? DEFAULT_SETTINGS.venueName,
    autoEmails: values.auto_emails ?? (() => {
      const row = rows.find((item) => item.setting_key === settingKeys.autoEmails);
      return {
        enabled: row?.auto_email_enabled === true,
        recipients: row?.ohd_email ? [row.ohd_email] : [...DEFAULT_SETTINGS.autoEmails.recipients],
      };
    })(),
  };
}

export async function saveSettings(patch) {
  const current = await getSettings();
  const next = { ...current, ...patch };
  const writes = [];

  if (patch.staffPin !== undefined) writes.push(upsertSetting(settingKeys.staffPin, next.staffPin));
  if (patch.privateMode !== undefined) writes.push(upsertSetting(settingKeys.privateMode, next.privateMode));
  if (patch.orgName !== undefined) writes.push(upsertSetting(settingKeys.orgName, next.orgName));
  if (patch.venueName !== undefined) writes.push(upsertSetting(settingKeys.venueName, next.venueName));
  if (patch.autoEmails !== undefined) writes.push(upsertSetting(settingKeys.autoEmails, next.autoEmails));

  await Promise.all(writes);
  return next;
}

// ---------- master lists ----------

export async function getMasterLists() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_value')
    .eq('setting_key', 'master_lists')
    .maybeSingle();
  throwIfError(error);
  return { ...seedLists, ...(data?.setting_value || {}) };
}

export async function saveMasterList(key, items) {
  const lists = await getMasterLists();
  const next = { ...lists, [key]: [...items] };
  await upsertSetting('master_lists', next);
  return next[key];
}

export async function addMasterItem(key, value) {
  const lists = await getMasterLists();
  const trimmed = String(value).trim();
  const exists = lists[key].some(
    (item) => item.toLowerCase() === trimmed.toLowerCase()
  );
  if (exists) return lists[key];
  return saveMasterList(key, [...lists[key], trimmed]);
}

export async function updateMasterItem(key, oldValue, newValue) {
  const lists = await getMasterLists();
  const trimmed = String(newValue).trim();
  return saveMasterList(
    key,
    lists[key].map((item) => (item === oldValue ? trimmed : item))
  );
}

export async function deleteMasterItem(key, value) {
  const lists = await getMasterLists();
  return saveMasterList(key, lists[key].filter((item) => item !== value));
}

export async function resetMasterLists() {
  const lists = { ...seedLists };
  await upsertSetting('master_lists', lists);
  return lists;
}

// ---------- venue layout ----------

export async function getVenueLayout() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_value')
    .eq('setting_key', 'venue_layout')
    .maybeSingle();
  throwIfError(error);
  const config = { ...DEFAULT_LAYOUT, ...(data?.setting_value || {}) };
  if (!config.path) return config;
  const { data: signed, error: signedError } = await supabase.storage
    .from('venue-assets')
    .createSignedUrl(config.path, 60 * 60);
  if (signedError) {
    console.error('Could not create venue layout URL', signedError);
    return { ...config, url: null };
  }
  return { ...config, url: signed?.signedUrl || null };
}

export async function saveVenueLayout(config) {
  const next = {
    path: config.path || null,
    zones: config.zones || DEFAULT_LAYOUT.zones,
    width: config.width || DEFAULT_LAYOUT.width,
    height: config.height || DEFAULT_LAYOUT.height,
  };
  await upsertSetting('venue_layout', next);
  return getVenueLayout();
}

export async function uploadVenueLayoutImage(file) {
  const path = 'venue/layout.png';
  const { error } = await supabase.storage
    .from('venue-assets')
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    });
  throwIfError(error);
  const current = await getVenueLayout();
  return saveVenueLayout({ ...current, path });
}

// ---------- contacts and sub-location suggestions ----------

export async function getContacts() {
  const rows = await getSettingRows();
  const contacts = rows.find((row) => row.setting_key === 'contacts')?.setting_value;
  return Array.isArray(contacts) ? contacts : [];
}

export async function saveContacts(contacts) {
  await upsertSetting('contacts', contacts);
  return contacts;
}

export async function getSubLocationSuggestions() {
  const rows = await getSettingRows();
  const suggestions = rows.find(
    (row) => row.setting_key === 'sub_location_suggestions'
  )?.setting_value;
  return Array.isArray(suggestions) ? suggestions : [];
}

export async function addSubLocationSuggestion(value) {
  const trimmed = String(value).trim();
  if (!trimmed) return getSubLocationSuggestions();
  const current = await getSubLocationSuggestions();
  if (current.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
    return current;
  }
  const next = [...current, trimmed].sort((a, b) => a.localeCompare(b));
  await upsertSetting('sub_location_suggestions', next);
  return next;
}

// ---------- issues ----------

export async function getIssues() {
  const [issuesResult, historyResult] = await Promise.all([
    supabase.from('issues').select('*').order('created_at', { ascending: false }),
    getWorkHistoryRows(),
  ]);
  throwIfError(issuesResult.error);
  const historiesByTicket = (historyResult || []).reduce((groups, entry) => {
    const entries = groups.get(entry.ticket_id) || [];
    entries.push(entry);
    groups.set(entry.ticket_id, entries);
    return groups;
  }, new Map());
  return Promise.all(
    (issuesResult.data || []).map((row) => mapIssueWithPhotos(row, historiesByTicket.get(row.ticket_id) || []))
  );
}

export async function createIssue(payload) {
  const { issuePhoto, ...issuePayload } = payload;
  const { data, error } = await supabase
    .from('issues')
    .insert(toIssueRow(issuePayload, { insert: true }))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error('The issue could not be created.');
  if (issuePhoto) await uploadPhotoForIssue(data.ticket_id, 'issue', issuePhoto);
  if (payload.subLocation) await addSubLocationSuggestion(payload.subLocation);
  const saved = await getIssueRow(data.ticket_id);
  return mapIssueWithPhotos(saved);
}

export async function updateIssue(id, patch) {
  const { data, error } = await supabase
    .from('issues')
    .update({ ...toIssueRow(patch), updated_at: new Date().toISOString() })
    .eq('ticket_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapIssueWithPhotos(data) : null;
}

export async function resolveIssue(id, resolution) {
  const { resolvedPhoto, closedPhoto, ...resolutionData } = resolution;
  const row = toIssueRow({
    ...resolutionData,
    status: 'Verified & Closed',
    resolvedAt: new Date().toISOString(),
  });
  if (closedPhoto !== undefined) row.closed_photo = closedPhoto || null;
  const { data, error } = await supabase
    .from('issues')
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq('ticket_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  if (!data) return null;
  if (resolvedPhoto) await uploadPhotoForIssue(id, 'resolved', resolvedPhoto);
  const saved = await getIssueRow(id);
  const history = await getWorkHistoryRows(id);
  return saved ? mapIssueWithPhotos(saved, history) : mapIssueWithPhotos(data, history);
}

// Upload / replace the completion (closed / after) photo on an issue and
// return the refreshed record so Before vs After views stay in sync.
export async function uploadResolvedPhoto(id, blob) {
  await uploadPhotoForIssue(id, 'resolved', blob);
  const saved = await getIssueRow(id);
  return saved ? mapIssueWithPhotos(saved) : null;
}

// Clear the completion photo (used when the closing evidence is replaced).
export async function clearResolvedPhoto(id) {
  return updateIssue(id, { resolvedPhotoPath: null });
}

// Replace the initial observation photo.
export async function uploadIssuePhoto(id, blob) {
  await uploadPhotoForIssue(id, 'issue', blob);
  const saved = await getIssueRow(id);
  return saved ? mapIssueWithPhotos(saved) : null;
}

// Remove the initial observation photo (row + storage object).
export async function clearIssuePhoto(id) {
  const row = await getIssueRow(id);
  if (row?.issue_photo_path) {
    const { error: storageError } = await supabase.storage
      .from('ticket-photos')
      .remove([row.issue_photo_path]);
    throwIfError(storageError);
  }
  return updateIssue(id, { issuePhotoPath: null });
}

export async function reopenIssue(id) {
  return updateIssue(id, {
    status: 'Open',
    resolvedByOwner: null,
    resolvedByStaff: null,
    resolutionNotes: null,
    resolvedAt: null,
  });
}

// ---------- work history ----------

function mapHistory(row) {
  return {
    id: row.history_id,
    ticketId: row.ticket_id,
    action: row.action,
    actor: row.actor,
    actorRole: row.actor_role || '',
    assignedTo: row.assigned_to || '',
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

export async function getWorkHistory(ticketId) {
  let query = supabase.from('work_history').select('*').order('created_at', { ascending: false });
  if (ticketId) query = query.eq('ticket_id', ticketId);
  const { data, error } = await query;
  throwIfError(error);
  return (data || []).map(mapHistory);
}

export async function addWorkHistory(entry) {
  const { data, error } = await supabase
    .from('work_history')
    .insert({
      ticket_id: entry.ticketId,
      action: entry.action,
      actor: entry.actor || 'System',
      actor_role: entry.actorRole || null,
      assigned_to: entry.assignedTo || null,
      notes: entry.notes || null,
    })
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapHistory(data) : null;
}

// ---------- inventory ----------

function mapItem(row) {
  const unit = row.uom || row.unit || 'Pcs';
  return {
    id: row.item_id,
    itemCode: row.item_code || '',
    itemName: row.item_name || '',
    reportDate: row.report_date || '',
    site: row.site || 'MAIN',
    scope: row.scope || '',
    uom: unit,
    unit,
    openingQty: Number(row.opening_qty) || 0,
    receivedQty: Number(row.received_qty) || 0,
    consumedQty: Number(row.consumed_qty) || 0,
    currentQty: Number(row.current_qty) || 0,
    minLimit: Number(row.min_limit) || 0,
    closingAmountQar: Number(row.closing_amount_qar) || 0,
    updatedAt: row.updated_at || null,
  };
}

function toItemRow(i, { insert = false } = {}) {
  const row = {};
  const itemCode = String(i.itemCode ?? '').trim();
  const itemName = String(i.itemName ?? '').trim();
  if (insert || i.itemCode !== undefined) row.item_code = itemCode || `ITEM-${Date.now()}`;
  if (insert || i.itemName !== undefined) row.item_name = itemName || itemCode || 'Unnamed Item';
  if (i.reportDate !== undefined || insert) row.report_date = i.reportDate || new Date().toISOString().slice(0, 10);
  if (i.site !== undefined || insert) row.site = i.site || 'MAIN';
  if (i.scope !== undefined || insert) row.scope = i.scope || 'General';
  if (i.uom !== undefined || i.unit !== undefined || insert) {
    const unit = i.uom || i.unit || 'Pcs';
    row.unit = unit;
    row.uom = unit;
  }
  if (i.openingQty !== undefined || insert) row.opening_qty = Number(i.openingQty) || 0;
  if (i.receivedQty !== undefined || insert) row.received_qty = Number(i.receivedQty) || 0;
  if (i.consumedQty !== undefined || insert) row.consumed_qty = Number(i.consumedQty) || 0;
  if (i.currentQty !== undefined || insert) row.current_qty = Number(i.currentQty) || 0;
  if (i.minLimit !== undefined || insert) row.min_limit = Number(i.minLimit) || 0;
  if (i.closingAmountQar !== undefined || insert) row.closing_amount_qar = Number(i.closingAmountQar) || 0;
  return row;
}

export async function getInventoryItems() {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .order('item_code', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapItem);
}

export async function createInventoryItem(payload) {
  const { data, error } = await supabase
    .from('inventory_items')
    .insert(toItemRow(payload, { insert: true }))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapItem(data) : null;
}

export async function updateInventoryItem(id, patch) {
  const { data, error } = await supabase
    .from('inventory_items')
    .update({ ...toItemRow(patch), updated_at: new Date().toISOString() })
    .eq('item_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapItem(data) : null;
}

function mapInventoryLog(row) {
  return {
    id: row.log_id,
    itemId: row.item_id,
    itemCode: row.item_code || '',
    itemName: row.item_name || '',
    type: row.entry_type || 'Consumption',
    date: row.entry_date || '',
    category: row.category || 'General',
    uom: row.unit || 'Pcs',
    qty: Number(row.quantity) || 0,
    returnedQty: Number(row.returned_qty) || 0,
    technician: row.technician || '',
    ticketRef: row.ticket_ref || '',
    notes: row.notes || '',
  };
}

function toInventoryLogRow(entry) {
  return {
    item_id: entry.itemId ?? null,
    item_code: entry.itemCode || null,
    item_name: entry.itemName || null,
    entry_type: entry.type || 'Consumption',
    entry_date: entry.date || new Date().toISOString().slice(0, 10),
    category: entry.category || 'General',
    unit: entry.uom || entry.unit || 'Pcs',
    quantity: Number(entry.qty) || 0,
    returned_qty: Number(entry.returnedQty) || 0,
    technician: entry.technician || null,
    ticket_ref: entry.ticketRef || null,
    notes: entry.notes || null,
  };
}

export async function getInventoryLogs() {
  const { data, error } = await supabase
    .from('inventory_logs')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('log_id', { ascending: false });
  throwIfError(error);
  return (data || []).map(mapInventoryLog);
}

export async function createInventoryLog(entry) {
  const { data, error } = await supabase
    .from('inventory_logs')
    .insert(toInventoryLogRow(entry))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapInventoryLog(data) : null;
}

export async function deleteInventoryLog(id) {
  const { error } = await supabase.from('inventory_logs').delete().eq('log_id', id);
  throwIfError(error);
}

export async function updateInventoryLog(id, patch) {
  const row = {};
  if (patch.itemId !== undefined) row.item_id = patch.itemId;
  if (patch.itemCode !== undefined) row.item_code = patch.itemCode || null;
  if (patch.itemName !== undefined) row.item_name = patch.itemName || null;
  if (patch.type !== undefined) row.entry_type = patch.type || 'Consumption';
  if (patch.date !== undefined) row.entry_date = patch.date || new Date().toISOString().slice(0, 10);
  if (patch.category !== undefined) row.category = patch.category || 'General';
  if (patch.uom !== undefined || patch.unit !== undefined) row.unit = patch.uom || patch.unit || 'Pcs';
  if (patch.qty !== undefined) row.quantity = Number(patch.qty) || 0;
  if (patch.returnedQty !== undefined) row.returned_qty = Number(patch.returnedQty) || 0;
  if (patch.technician !== undefined) row.technician = patch.technician || null;
  if (patch.ticketRef !== undefined) row.ticket_ref = patch.ticketRef || null;
  if (patch.notes !== undefined) row.notes = patch.notes || null;
  const { data, error } = await supabase
    .from('inventory_logs')
    .update(row)
    .eq('log_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapInventoryLog(data) : null;
}

export async function deleteInventoryItem(id) {
  const { error } = await supabase.from('inventory_items').delete().eq('item_id', id);
  throwIfError(error);
}

export async function deleteIssue(id) {
  const row = await getIssueRow(id);
  const photoPaths = [row?.issue_photo_path, row?.resolved_photo_path || row?.closed_photo].filter(Boolean);
  if (photoPaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from('ticket-photos')
      .remove(photoPaths);
    throwIfError(storageError);
  }
  const { error } = await supabase.from('issues').delete().eq('ticket_id', id);
  throwIfError(error);
  return getIssues();
}
