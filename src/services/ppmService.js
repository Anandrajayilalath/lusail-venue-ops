// Supabase persistence layer for the PPM & Inspections module:
// asset register, roadmap/schedule tasks, and the execution & rectification log.

import { supabase } from '@/services/supabaseClient';

const FREQUENCY_DAYS = {
  Daily: 1,
  Weekly: 7,
  'Bi-Weekly': 14,
  Monthly: 30,
  Quarterly: 91,
  'Bi-Annual': 182,
  Annual: 365,
};

export const PPM_FREQUENCIES = Object.keys(FREQUENCY_DAYS);
export const PPM_STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Overdue', 'Action Required'];
export const PPM_RESULTS = ['Pass', 'Fail - Minor', 'Fail - Major'];
export const PPM_CRITICALITIES = ['Low', 'Medium', 'High', 'Critical'];

function throwIfError(error) {
  if (error) throw error;
}

function mapAsset(row) {
  return {
    id: row.sl_no,
    building: row.building,
    floor: row.floor,
    location: row.location,
    locationNo: row.location_no || '',
    room: row.room || '',
    scope: row.scope || '',
    item: row.item,
    criticality: row.criticality,
    owner: row.owner || '',
    specNotes: row.spec_notes || '',
  };
}

function mapTask(row) {
  return {
    id: row.task_id,
    building: row.building,
    floor: row.floor,
    location: row.location,
    locationNo: row.location_no || '',
    room: row.room || '',
    scope: row.scope || '',
    item: row.item,
    focus: row.focus || '',
    priority: row.priority,
    checklist: row.checklist || '',
    frequency: row.frequency,
    assignedTech: row.assigned_tech || '',
    inspectedBy: row.inspected_by || '',
    inspectionDate: row.inspection_date || '',
    inspectionTime: row.inspection_time || '',
    nextDueDate: row.next_due_date || '',
    status: row.status,
    openClosed: row.open_closed || 'Open',
    assignedTo: row.assigned_to || '',
    rectifiedBy: row.rectified_by || '',
    rectifiedDate: row.rectified_date || '',
    rectifiedTime: row.rectified_time || '',
  };
}

function mapInspection(row) {
  return {
    id: row.log_id,
    taskId: row.task_id,
    building: row.building,
    floor: row.floor,
    location: row.location,
    locationNo: row.location_no || '',
    room: row.room || '',
    scope: row.scope || '',
    item: row.item,
    loggedIssue: row.logged_issue || '',
    repeatCount: row.repeat_count || 0,
    inspectedBy: row.inspected_by || '',
    inspectionDate: row.inspection_date,
    inspectionTime: row.inspection_time || '',
    result: row.result,
    woRef: row.wo_ref || '',
    assignedTo: row.assigned_to || '',
    rectifiedBy: row.rectified_by || '',
    rectifiedDate: row.rectified_date || '',
    rectifiedTime: row.rectified_time || '',
    woStatus: row.wo_status || 'Open',
  };
}

function toTaskRow(t) {
  const row = {};
  if (t.building !== undefined) row.building = t.building;
  if (t.floor !== undefined) row.floor = t.floor;
  if (t.location !== undefined) row.location = t.location;
  if (t.locationNo !== undefined) row.location_no = t.locationNo || null;
  if (t.room !== undefined) row.room = t.room || null;
  if (t.scope !== undefined) row.scope = t.scope || null;
  if (t.item !== undefined) row.item = t.item;
  if (t.focus !== undefined) row.focus = t.focus || null;
  if (t.priority !== undefined) row.priority = t.priority;
  if (t.checklist !== undefined) row.checklist = t.checklist || null;
  if (t.frequency !== undefined) row.frequency = t.frequency;
  if (t.assignedTech !== undefined) row.assigned_tech = t.assignedTech || null;
  if (t.inspectedBy !== undefined) row.inspected_by = t.inspectedBy || null;
  if (t.inspectionDate !== undefined) row.inspection_date = t.inspectionDate || null;
  if (t.inspectionTime !== undefined) row.inspection_time = t.inspectionTime || null;
  if (t.nextDueDate !== undefined) row.next_due_date = t.nextDueDate || null;
  if (t.status !== undefined) row.status = t.status;
  if (t.openClosed !== undefined) row.open_closed = t.openClosed;
  if (t.assignedTo !== undefined) row.assigned_to = t.assignedTo || null;
  if (t.rectifiedBy !== undefined) row.rectified_by = t.rectifiedBy || null;
  if (t.rectifiedDate !== undefined) row.rectified_date = t.rectifiedDate || null;
  if (t.rectifiedTime !== undefined) row.rectified_time = t.rectifiedTime || null;
  return row;
}

function toAssetRow(a) {
  return {
    building: a.building,
    floor: a.floor || 'N/A (External / Single Level)',
    location: a.location,
    location_no: a.locationNo || null,
    room: a.room || null,
    scope: a.scope || null,
    item: a.item,
    criticality: a.criticality || 'Medium',
    owner: a.owner || null,
    spec_notes: a.specNotes || null,
  };
}

function toInspectionRow(i) {
  return {
    task_id: i.taskId ?? null,
    building: i.building,
    floor: i.floor || 'N/A (External / Single Level)',
    location: i.location,
    location_no: i.locationNo || null,
    room: i.room || null,
    scope: i.scope || null,
    item: i.item,
    logged_issue: i.loggedIssue || null,
    repeat_count: i.repeatCount || 0,
    inspected_by: i.inspectedBy || null,
    inspection_date: i.inspectionDate,
    inspection_time: i.inspectionTime || null,
    result: i.result,
    wo_ref: i.woRef || null,
    assigned_to: i.assignedTo || null,
    rectified_by: i.rectifiedBy || null,
    rectified_date: i.rectifiedDate || null,
    rectified_time: i.rectifiedTime || null,
    wo_status: i.woStatus || 'Open',
  };
}

function toInspectionPatchRow(patch) {
  const row = {};
  if (patch.loggedIssue !== undefined) row.logged_issue = patch.loggedIssue || null;
  if (patch.inspectedBy !== undefined) row.inspected_by = patch.inspectedBy || null;
  if (patch.inspectionDate !== undefined) row.inspection_date = patch.inspectionDate || null;
  if (patch.inspectionTime !== undefined) row.inspection_time = patch.inspectionTime || null;
  if (patch.result !== undefined) row.result = patch.result;
  if (patch.woRef !== undefined) row.wo_ref = patch.woRef || null;
  if (patch.assignedTo !== undefined) row.assigned_to = patch.assignedTo || null;
  if (patch.rectifiedBy !== undefined) row.rectified_by = patch.rectifiedBy || null;
  if (patch.rectifiedDate !== undefined) row.rectified_date = patch.rectifiedDate || null;
  if (patch.rectifiedTime !== undefined) row.rectified_time = patch.rectifiedTime || null;
  if (patch.woStatus !== undefined) row.wo_status = patch.woStatus;
  if (patch.wo_status !== undefined) row.wo_status = patch.wo_status;
  return row;
}

// Next due date = inspection date + frequency interval.
export function computeNextDue(inspectionDate, frequency) {
  if (!inspectionDate) return '';
  const days = FREQUENCY_DAYS[frequency] || 30;
  const d = new Date(inspectionDate);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- assets ----------

export async function getPpmAssets() {
  const { data, error } = await supabase
    .from('ppm_assets')
    .select('*')
    .order('sl_no', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapAsset);
}

export async function createPpmAsset(payload) {
  const { data, error } = await supabase
    .from('ppm_assets')
    .insert(toAssetRow(payload))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapAsset(data) : null;
}

export async function updatePpmAsset(id, patch) {
  const { data, error } = await supabase
    .from('ppm_assets')
    .update(toAssetRow(patch))
    .eq('sl_no', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapAsset(data) : null;
}

export async function deletePpmAsset(id) {
  const { error } = await supabase.from('ppm_assets').delete().eq('sl_no', id);
  throwIfError(error);
}

export async function importPpmAssets(assets) {
  const rows = assets.map(toAssetRow);
  const { data, error } = await supabase.from('ppm_assets').insert(rows).select('*');
  throwIfError(error);
  return (data || []).map(mapAsset);
}

// ---------- roadmap / schedule tasks ----------

export async function getPpmTasks() {
  const { data, error } = await supabase
    .from('ppm_tasks')
    .select('*')
    .order('task_id', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapTask);
}

export async function createPpmTask(payload) {
  const { data, error } = await supabase
    .from('ppm_tasks')
    .insert(toTaskRow(payload))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapTask(data) : null;
}

export async function updatePpmTask(id, patch) {
  const { data, error } = await supabase
    .from('ppm_tasks')
    .update(toTaskRow(patch))
    .eq('task_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapTask(data) : null;
}

export async function deletePpmTask(id) {
  const { error } = await supabase.from('ppm_tasks').delete().eq('task_id', id);
  throwIfError(error);
}

// ---------- inspections log ----------

export async function getPpmInspections() {
  const { data, error } = await supabase
    .from('ppm_inspections')
    .select('*')
    .order('log_id', { ascending: false });
  throwIfError(error);
  return (data || []).map(mapInspection);
}

export async function createPpmInspection(payload) {
  const { data, error } = await supabase
    .from('ppm_inspections')
    .insert(toInspectionRow(payload))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapInspection(data) : null;
}

export async function updatePpmInspection(id, patch) {
  const { data, error } = await supabase
    .from('ppm_inspections')
    .update(toInspectionPatchRow(patch))
    .eq('log_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapInspection(data) : null;
}

export async function deletePpmInspection(id) {
  const { error } = await supabase.from('ppm_inspections').delete().eq('log_id', id);
  throwIfError(error);
}
