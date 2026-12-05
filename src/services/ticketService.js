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
};

function throwIfError(error) {
  if (error) throw error;
}

function mapIssue(row) {
  return {
    id: row.ticket_id,
    building: row.building,
    floor: row.floor,
    location: row.location,
    subLocation: row.sub_location || '',
    unitNumber: row.unit_number || '',
    itemName: row.item_name || '',
    scope: row.scope,
    rootCause: row.root_cause || '',
    description: row.description,
    priority: row.priority,
    essential: row.essential,
    assignedOwner: row.assigned_owner,
    concernedName: row.concerned_name || '',
    concernedEmail: row.concerned_email || '',
    concernedWhatsapp: row.concerned_whatsapp || '',
    taskCategory: row.task_category || 'CM',
    assignedTech: row.assigned_tech || '',
    status: row.status,
    createdAt: row.created_at,
    resolvedByOwner: row.resolved_by_owner,
    resolvedByStaff: row.resolved_by_staff,
    resolutionNotes: row.resolution_notes,
    resolvedAt: row.resolved_at,
    mapX: row.map_x === null || row.map_x === undefined ? null : Number(row.map_x),
    mapY: row.map_y === null || row.map_y === undefined ? null : Number(row.map_y),
    mapBuilding: row.map_building || null,
    issuePhotoUrl: null,
    resolvedPhotoUrl: null,
  };
}

async function signedPhotoUrl(path) {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from('ticket-photos')
    .createSignedUrl(path, 60 * 60);
  if (error) {
    console.error('Could not create ticket photo URL', error);
    return null;
  }
  return data?.signedUrl || null;
}

async function mapIssueWithPhotos(row) {
  const issue = mapIssue(row);
  const [issuePhotoUrl, resolvedPhotoUrl] = await Promise.all([
    signedPhotoUrl(row.issue_photo_path),
    signedPhotoUrl(row.resolved_photo_path),
  ]);
  return { ...issue, issuePhotoUrl, resolvedPhotoUrl };
}

function toIssueRow(payload) {
  const row = {};
  if (payload.building !== undefined) row.building = payload.building;
  if (payload.floor !== undefined) row.floor = payload.floor;
  if (payload.location !== undefined) row.location = payload.location;
  if (payload.subLocation !== undefined) row.sub_location = payload.subLocation || null;
  if (payload.unitNumber !== undefined) row.unit_number = payload.unitNumber || null;
  if (payload.itemName !== undefined) row.item_name = payload.itemName || null;
  if (payload.scope !== undefined) row.scope = payload.scope;
  if (payload.rootCause !== undefined) row.root_cause = payload.rootCause || null;
  if (payload.description !== undefined) row.description = payload.description;
  if (payload.priority !== undefined) row.priority = payload.priority;
  if (payload.essential !== undefined) row.essential = payload.essential;
  if (payload.assignedOwner !== undefined) row.assigned_owner = payload.assignedOwner;
  if (payload.taskCategory !== undefined) row.task_category = payload.taskCategory || 'CM';
  if (payload.assignedTech !== undefined) row.assigned_tech = payload.assignedTech || null;
  if (payload.concernedName !== undefined) row.concerned_name = payload.concernedName || null;
  if (payload.concernedEmail !== undefined) row.concerned_email = payload.concernedEmail || null;
  if (payload.concernedWhatsapp !== undefined) row.concerned_whatsapp = payload.concernedWhatsapp || null;
  if (payload.status !== undefined) row.status = payload.status;
  if (payload.resolvedByOwner !== undefined) row.resolved_by_owner = payload.resolvedByOwner;
  if (payload.resolvedByStaff !== undefined) row.resolved_by_staff = payload.resolvedByStaff;
  if (payload.resolutionNotes !== undefined) row.resolution_notes = payload.resolutionNotes;
  if (payload.resolvedAt !== undefined) row.resolved_at = payload.resolvedAt;
  if (payload.mapX !== undefined) row.map_x = payload.mapX;
  if (payload.mapY !== undefined) row.map_y = payload.mapY;
  if (payload.mapBuilding !== undefined) row.map_building = payload.mapBuilding;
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
  const { error: updateError } = await supabase
    .from('issues')
    .update({ [column]: path, updated_at: new Date().toISOString() })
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

async function getSettingRows() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('setting_key, setting_value');
  throwIfError(error);
  return data || [];
}

async function upsertSetting(settingKey, settingValue) {
  const { error } = await supabase.from('app_settings').upsert(
    {
      setting_key: settingKey,
      setting_value: settingValue,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' }
  );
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
    autoEmails: values.auto_emails ?? DEFAULT_SETTINGS.autoEmails,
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
  if (patch.autoEmails !== undefined) writes.push(upsertSetting('auto_emails', next.autoEmails));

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
  const { data, error } = await supabase
    .from('issues')
    .select('*')
    .order('created_at', { ascending: false });
  throwIfError(error);
  return Promise.all((data || []).map(mapIssueWithPhotos));
}

export async function createIssue(payload) {
  const { issuePhoto, ...issuePayload } = payload;
  const { data, error } = await supabase
    .from('issues')
    .insert(toIssueRow(issuePayload))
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
  const { resolvedPhoto, ...resolutionData } = resolution;
  const updated = await updateIssue(id, {
    ...resolutionData,
    status: 'Verified & Closed',
    resolvedAt: new Date().toISOString(),
  });
  if (!updated) return null;
  if (resolvedPhoto) await uploadPhotoForIssue(id, 'resolved', resolvedPhoto);
  const saved = await getIssueRow(id);
  return mapIssueWithPhotos(saved);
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
  return {
    id: row.item_id,
    itemCode: row.item_code,
    itemName: row.item_name,
    scope: row.scope || '',
    currentQty: Number(row.current_qty) || 0,
    minLimit: Number(row.min_limit) || 0,
    unit: row.unit || '',
    updatedAt: row.updated_at,
  };
}

function toItemRow(i) {
  const row = {};
  if (i.itemCode !== undefined) row.item_code = i.itemCode.trim();
  if (i.itemName !== undefined) row.item_name = i.itemName;
  if (i.scope !== undefined) row.scope = i.scope || null;
  if (i.currentQty !== undefined) row.current_qty = i.currentQty;
  if (i.minLimit !== undefined) row.min_limit = i.minLimit;
  if (i.unit !== undefined) row.unit = i.unit || null;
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
    .insert(toItemRow(payload))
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

export async function deleteInventoryItem(id) {
  const { error } = await supabase.from('inventory_items').delete().eq('item_id', id);
  throwIfError(error);
}

export async function deleteIssue(id) {
  const row = await getIssueRow(id);
  const photoPaths = [row?.issue_photo_path, row?.resolved_photo_path].filter(Boolean);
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
