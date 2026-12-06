// Supabase persistence for the Event Timelines module: planning tasks and
// procurement requests.

import { supabase } from '@/services/supabaseClient';

export const EVENT_NAMES = ['F1', 'MotoGP', 'WEC', 'Karting', 'GEN', 'Local'];
export const TASK_STATUSES = ['Open', 'Ongoing', 'Procurement', 'On Hold', 'Delayed', 'Close'];
export const PR_STATUSES = ['Open', 'Ongoing', 'On Hold', 'Delayed', 'Closed'];
export const PR_CATEGORIES = ['Project', 'Material', 'Tender', 'Service'];
export const PR_STAGES = [
  'PR Raised',
  'RFQ / Quotation',
  'PO Issued',
  'COC - Pending',
  'COC - In Review',
  'COC - Issued',
];

function throwIfError(error) {
  if (error) throw error;
}

function mapTask(row) {
  return {
    id: row.task_id,
    ref: row.task_ref || `TSK-${row.task_id || 'NEW'}`,
    event: row.event_name || 'GEN',
    description: row.description || '',
    building: row.building || '',
    location: row.location || '',
    unitNumber: row.unit_number || '',
    scope: row.scope || '',
    priority: row.priority || 'Medium',
    leadDays: Number(row.lead_days) || 0,
    eventDate: row.event_date || '',
    prepStartDate: row.prep_start_date || row.event_date || '',
    status: row.status || 'Open',
    assignedTech: row.assigned_tech || '',
    procurementId: row.procurement_id ?? null,
  };
}

function mapPr(row) {
  return {
    id: row.pr_id,
    prNumber: row.pr_number || `PR-${row.pr_id || 'NEW'}`,
    requestDate: row.request_date || '',
    event: row.event_name || 'GEN',
    description: row.description || '',
    category: row.category || 'Project',
    status: row.status || 'Open',
    stage: row.stage || 'PR Raised',
    costQar: Number(row.cost_qar) || 0,
    poRef: row.po_ref || '',
    taskId: row.task_id ?? null,
  };
}

function toTaskRow(t, { insert = false } = {}) {
  const row = {};
  if (insert || t.ref !== undefined) row.task_ref = t.ref || null;
  if (insert || t.event !== undefined) row.event_name = t.event || 'GEN';
  if (insert || t.description !== undefined) row.description = t.description || 'Event preparation task';
  if (t.building !== undefined) row.building = t.building || null;
  if (t.location !== undefined) row.location = t.location || null;
  if (t.unitNumber !== undefined) row.unit_number = t.unitNumber || null;
  if (t.scope !== undefined) row.scope = t.scope || null;
  if (insert || t.priority !== undefined) row.priority = t.priority || 'Medium';
  if (insert || t.leadDays !== undefined) row.lead_days = Number(t.leadDays) || 0;
  if (insert || t.eventDate !== undefined) row.event_date = t.eventDate || new Date().toISOString().slice(0, 10);
  if (t.prepStartDate !== undefined) row.prep_start_date = t.prepStartDate || null;
  if (insert || t.status !== undefined) row.status = t.status || 'Open';
  if (t.assignedTech !== undefined) row.assigned_tech = t.assignedTech || null;
  if (t.procurementId !== undefined) row.procurement_id = t.procurementId ?? null;
  return row;
}

function toPrRow(p, { insert = false } = {}) {
  const row = {};
  if (insert || p.prNumber !== undefined) row.pr_number = p.prNumber || `PR-${Date.now()}`;
  if (insert || p.requestDate !== undefined) row.request_date = p.requestDate || new Date().toISOString().slice(0, 10);
  if (insert || p.event !== undefined) row.event_name = p.event || 'GEN';
  if (insert || p.description !== undefined) row.description = p.description || 'Procurement request';
  if (insert || p.category !== undefined) row.category = p.category || 'Project';
  if (insert || p.status !== undefined) row.status = p.status || 'Open';
  if (insert || p.stage !== undefined) row.stage = p.stage || 'PR Raised';
  if (insert || p.costQar !== undefined) row.cost_qar = Number(p.costQar) || 0;
  if (p.poRef !== undefined) row.po_ref = p.poRef || null;
  if (p.taskId !== undefined) row.task_id = p.taskId ?? null;
  return row;
}

// ---------- planning tasks ----------

export async function getEventTasks() {
  const { data, error } = await supabase
    .from('event_tasks')
    .select('*')
    .order('event_date', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapTask);
}

export async function createEventTask(payload) {
  const { data, error } = await supabase
    .from('event_tasks')
    .insert(toTaskRow(payload, { insert: true }))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapTask(data) : null;
}

export async function updateEventTask(id, patch) {
  const { data, error } = await supabase
    .from('event_tasks')
    .update(toTaskRow(patch))
    .eq('task_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapTask(data) : null;
}

export async function deleteEventTask(id) {
  const { error } = await supabase.from('event_tasks').delete().eq('task_id', id);
  throwIfError(error);
}

// Prep start = event date minus lead days.
export function computePrepStart(eventDate, leadDays) {
  if (!eventDate) return '';
  const d = new Date(eventDate);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() - (Number(leadDays) || 0));
  return d.toISOString().slice(0, 10);
}

// ---------- procurement requests ----------

export async function getProcurementRequests() {
  const { data, error } = await supabase
    .from('procurement_requests')
    .select('*')
    .order('pr_id', { ascending: true });
  throwIfError(error);
  return (data || []).map(mapPr);
}

export async function createProcurementRequest(payload) {
  const { data, error } = await supabase
    .from('procurement_requests')
    .insert(toPrRow(payload, { insert: true }))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapPr(data) : null;
}

export async function updateProcurementRequest(id, patch) {
  const row = {};
  if (patch.prNumber !== undefined) row.pr_number = patch.prNumber;
  if (patch.requestDate !== undefined) row.request_date = patch.requestDate;
  if (patch.event !== undefined) row.event_name = patch.event;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.stage !== undefined) row.stage = patch.stage;
  if (patch.costQar !== undefined) row.cost_qar = patch.costQar;
  if (patch.poRef !== undefined) row.po_ref = patch.poRef || null;
  if (patch.taskId !== undefined) row.task_id = patch.taskId;
  const { data, error } = await supabase
    .from('procurement_requests')
    .update(row)
    .eq('pr_id', id)
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapPr(data) : null;
}

export async function deleteProcurementRequest(id) {
  const { error: unlinkError } = await supabase
    .from('event_tasks')
    .update({ procurement_id: null })
    .eq('procurement_id', id);
  throwIfError(unlinkError);
  const { error } = await supabase.from('procurement_requests').delete().eq('pr_id', id);
  throwIfError(error);
}
