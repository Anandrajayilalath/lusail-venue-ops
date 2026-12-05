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
    ref: row.task_ref || `TSK-${row.task_id}`,
    event: row.event_name,
    description: row.description,
    building: row.building || '',
    location: row.location || '',
    unitNumber: row.unit_number || '',
    scope: row.scope || '',
    priority: row.priority,
    leadDays: row.lead_days || 0,
    eventDate: row.event_date,
    prepStartDate: row.prep_start_date || row.event_date,
    status: row.status,
    assignedTech: row.assigned_tech || '',
    procurementId: row.procurement_id,
  };
}

function mapPr(row) {
  return {
    id: row.pr_id,
    prNumber: row.pr_number,
    requestDate: row.request_date,
    event: row.event_name,
    description: row.description,
    category: row.category,
    status: row.status,
    stage: row.stage,
    costQar: row.cost_qar === null ? 0 : Number(row.cost_qar),
    poRef: row.po_ref || '',
    taskId: row.task_id,
  };
}

function toTaskRow(t) {
  return {
    task_ref: t.ref || null,
    event_name: t.event,
    description: t.description,
    building: t.building || null,
    location: t.location || null,
    unit_number: t.unitNumber || null,
    scope: t.scope || null,
    priority: t.priority || 'Medium',
    lead_days: Number(t.leadDays) || 0,
    event_date: t.eventDate,
    prep_start_date: t.prepStartDate || null,
    status: t.status || 'Open',
    assigned_tech: t.assignedTech || null,
    procurement_id: t.procurementId ?? null,
  };
}

function toPrRow(p) {
  const row = {
    pr_number: p.prNumber,
    request_date: p.requestDate,
    event_name: p.event,
    description: p.description,
    category: p.category,
    status: p.status || 'Open',
    stage: p.stage || 'PR Raised',
    cost_qar: p.costQar === undefined ? 0 : p.costQar,
    po_ref: p.poRef || null,
    task_id: p.taskId ?? null,
  };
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
    .insert(toTaskRow(payload))
    .select('*')
    .maybeSingle();
  throwIfError(error);
  return data ? mapTask(data) : null;
}

export async function updateEventTask(id, patch) {
  const { data, error } = await supabase
    .from('event_tasks')
    .update(patch.procurementId !== undefined ? { procurement_id: patch.procurementId } : toTaskRow(patch))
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
    .insert(toPrRow(payload))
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
  const { error } = await supabase.from('procurement_requests').delete().eq('pr_id', id);
  throwIfError(error);
}
