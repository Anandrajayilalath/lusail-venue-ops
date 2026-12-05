// Pure formatting & messaging helpers shared across the UI.

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function priorityClasses(priority) {
  switch (priority) {
    case 'Critical':
      return 'bg-red-500/15 text-red-300 border-red-500/40';
    case 'High':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/40';
    case 'Medium':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    default:
      return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
  }
}

export function statusClasses(status) {
  switch (status) {
    case 'Resolved':
    case 'Verified & Closed':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'Closed':
      return 'bg-slate-500/15 text-slate-300 border-slate-500/40';
    case 'In Progress':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/40';
    case 'Pending Verification':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    default:
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
  }
}

// Build the short technician quick-share line.
export function quickShareText(issue) {
  const path = locationPath(issue);
  return `Ticket ID: ${issue.id} | ${path} | ${issue.scope}`;
}

// Full body used in WhatsApp / Email notifications after registration.
export function notifyBody(issue) {
  const essentialLine = issue.essential
    ? 'Essential Issue — MUST be cleared before next event'
    : 'Not essential';
  return [
    `Ticket ID: ${issue.id}`,
    `Category: ${issue.taskCategory || 'CM'}`,
    `Location Path: ${locationPath(issue) || '—'}`,
    `Building / Area: ${issue.building}`,
    `Location: ${issue.location}`,
    `Unit No.: ${issue.unitNumber || '—'}`,
    `Floor / Level: ${issue.floor}`,
    `Sub-Location: ${issue.subLocation || '—'}`,
    `Item / Fixture: ${issue.itemName || '—'}`,
    `Scope: ${issue.scope}`,
    `Root Cause: ${issue.rootCause || '—'}`,
    `Priority: ${issue.priority}`,
    essentialLine,
    `Assigned Owner: ${issue.assignedOwner}`,
    issue.assignedTech ? `Assigned Technician: ${issue.assignedTech}` : '',
    issue.issuePhotoUrl ? `Issue Photo: ${issue.issuePhotoUrl}` : '',
    `Concerned Person: ${issue.concernedName || '—'}`,
    `Description: ${issue.description}`,
  ].join('\n');
}

// Full location-to-item path: Building - Location - Unit - Floor - Sub-Location - Item.
export function locationPath(issue) {
  if (!issue) return '';
  const parts = [
    issue.building,
    issue.location,
    issue.unitNumber,
    issue.floor ? String(issue.floor).replace(/\s*\([^)]*\)\s*/, '') : '',
    issue.subLocation,
    issue.itemName,
  ];
  return parts.filter(Boolean).join(' - ');
}

export function whatsappUrl(phone, text) {
  const clean = (phone || '').replace(/[^0-9]/g, '');
  return `https://wa.me/${clean || '974'}?text=${encodeURIComponent(text)}`;
}

export function emailUrl(to, subject, body) {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${to || ''}?${params.toString()}`;
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  // Legacy fallback for non-secure contexts.
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}
