// Central notification helper: logs an email payload for the backend/outbox and
// falls back to a mailto: link when no mail backend is configured. When the
// auto-email master switch (Settings) is off, nothing is sent.

const MAILTO_FALLBACK = true;

export const OHD_RECIPIENTS = ['OP.helpdesk@lcsc.qa', 'operations@circuitlosail.com'];
export const HEAD_RECIPIENT = 'r.manzur@lcsc.qa';

function baseRecipients() {
  return [HEAD_RECIPIENT, ...OHD_RECIPIENTS];
}

function logPayload(kind, to, subject, body, photoUrl) {
  // eslint-disable-next-line no-console
  console.info('[email-payload]', kind, { to, subject, photoUrl, body });
}

function mailtoLink(to, subject, body) {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${to.join(',')}?${params.toString()}`;
}

function dispatch(kind, to, subject, body, photoUrl) {
  logPayload(kind, to, subject, body, photoUrl);
  if (MAILTO_FALLBACK) {
    const link = mailtoLink(to, subject, body);
    const win = window.open(link, '_self');
    if (!win) window.location.href = link;
  }
}

export function notifyIssueAssigned({ issue, autoEmails, actorName }) {
  if (!autoEmails?.enabled) return;
  const to = [...baseRecipients()];
  const subject = `LIC Ticket ${issue.id} assigned — ${issue.building} ${issue.location}`;
  const body = [
    `Ticket ${issue.id} was ${issue.status === 'Open' ? 'registered and assigned' : 'reassigned'} by ${actorName}.`,
    `Assigned Technician: ${issue.assignedTech || '—'}`,
    `Owner Team: ${issue.assignedOwner}`,
    `Category: ${issue.taskCategory || 'CM'}`,
    `Location: ${issue.building} · ${issue.location} · ${issue.unitNumber || '—'}`,
    `Priority: ${issue.priority}`,
    `Description: ${issue.description}`,
    issue.issuePhotoUrl ? `Issue Photo: ${issue.issuePhotoUrl}` : 'Issue Photo: none',
  ].join('\n');
  dispatch('issue-assigned', to, subject, body, issue.issuePhotoUrl);
}

export function notifyEventTaskAssigned({ task, technician, autoEmails }) {
  if (!autoEmails?.enabled) return;
  const to = [...baseRecipients()];
  const subject = `Event task ${task.ref || task.id} — ${task.event} on ${task.eventDate}`;
  const body = [
    `Event task assigned: ${task.description}`,
    `Technician: ${technician || '—'}`,
    `Event: ${task.event} · Event date ${task.eventDate}`,
    `Prep starts ${task.prepStartDate || '—'}`,
    `Location: ${task.building || '—'} · ${task.location || '—'} ${task.unitNumber || ''}`,
  ].join('\n');
  dispatch('event-task', to, subject, body);
}

export function notifyPpmDue({ task, autoEmails }) {
  if (!autoEmails?.enabled) return;
  const to = [...baseRecipients()];
  const subject = `PPM due ${task.nextDueDate} — ${task.item} (${task.building})`;
  const body = [
    `PPM reminder: ${task.item} — ${task.focus || 'routine inspection'}`,
    `Assigned Technician: ${task.assignedTech || task.assignedTo || '—'}`,
    `Frequency: ${task.frequency} · Due: ${task.nextDueDate}`,
    `Location: ${task.building} · ${task.location} ${task.locationNo || ''}`,
  ].join('\n');
  dispatch('ppm-due', to, subject, body);
}

export function notifyLowStock({ item, autoEmails }) {
  // Low-stock alerts always include Head + OHD/Operations regardless of the
  // auto-email toggle (purchase escalation is mandatory).
  const to = Array.from(new Set([HEAD_RECIPIENT, ...OHD_RECIPIENTS]));
  const subject = `Low Stock — Purchase Required: ${item.itemCode} ${item.itemName}`;
  const body = [
    `Item: ${item.itemCode} — ${item.itemName}`,
    `Scope / Category: ${item.scope || '—'}`,
    `Current Qty: ${item.currentQty} ${item.unit || ''}`,
    `Min Limit: ${item.minLimit} ${item.unit || ''}`,
    '',
    'Stock has fallen to or below the minimum limit. A purchase request is required.',
  ].join('\n');
  logPayload('low-stock', to, subject, body);
  if (autoEmails?.enabled) {
    dispatch('low-stock', to, subject, body);
  } else {
    logPayload('low-stock-suppressed-mailto', to, subject, body);
  }
}
