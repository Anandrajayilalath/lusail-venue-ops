import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserX,
  Wrench,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Modal, Field, Input, Select, Textarea, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import {
  COMM_CHANNELS,
  COMM_PRIORITIES,
  COMM_STATUSES,
} from '@/services/adminService';
import { formatDateTime } from '@/utils/format';

const emptyForm = (currentUser) => ({
  refNo: '',
  dateTime: toDateTimeInput(new Date()),
  requesterName: currentUser?.fullName || '',
  requesterDivision: currentUser?.team || 'Operations',
  channel: 'Radio',
  building: '',
  location: '',
  eventActivity: '',
  priority: 'Medium',
  description: '',
  assignedTo: '',
  status: 'Open',
  completedTime: '',
  notes: '',
});

const statusClasses = {
  Open: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  'In Progress': 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  'Pending Reply': 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  Resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
};

// datetime-local inputs work in local time, so convert from UTC before filling them
function toDateTimeInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

// Quote a CSV cell and stop Excel from running it as a formula
function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function CommModal({ open, initial, onClose, onSubmit, staffAccounts, lists, currentUser }) {
  const [form, setForm] = useState(() => initial ? { ...emptyForm(currentUser), ...initial, dateTime: toDateTimeInput(initial.dateTime || initial.createdAt), completedTime: toDateTimeInput(initial.completedTime) } : emptyForm(currentUser));
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const valid = form.requesterName.trim() && form.description.trim();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Fill Completed Time on Resolved, clear it if the request is reopened
  const setStatus = (status) =>
    setForm((current) => ({
      ...current,
      status,
      completedTime: status === 'Resolved' ? current.completedTime || toDateTimeInput(new Date()) : '',
    }));

  const buildPayload = () => ({
    ...form,
    refNo: form.refNo || undefined,
    dateTime: form.dateTime ? new Date(form.dateTime).toISOString() : new Date().toISOString(),
    completedTime: form.completedTime ? new Date(form.completedTime).toISOString() : null,
    ourStaffName: form.requesterName,
    ourTeam: form.requesterDivision,
    contactedName: form.requesterName,
    contactedDept: form.requesterDivision,
    summary: form.description,
    latestResult: form.notes,
    followUpStatus: form.status === 'Resolved' ? 'Resolved / Closed' : form.status === 'Pending Reply' ? 'Pending Reply' : 'Action Required',
  });

  const submit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError('');
    try {
      await onSubmit(buildPayload());
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not save the request. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={initial ? 'Edit Operations Request' : 'Log Operations Request'} subtitle="Capture the request, owner, response, and latest result" maxWidth="max-w-3xl">
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Ref #"><Input value={form.refNo} onChange={(e) => set('refNo', e.target.value)} placeholder="Auto-generated" /></Field>
          <Field label="Date & Time" required><Input type="datetime-local" value={form.dateTime} onChange={(e) => set('dateTime', e.target.value)} /></Field>
          <Field label="Channel" required><Select value={form.channel} onChange={(e) => set('channel', e.target.value)}>{COMM_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</Select></Field>
          <Field label="Requester" required><Input value={form.requesterName} onChange={(e) => set('requesterName', e.target.value)} /></Field>
          <Field label="Division"><Input value={form.requesterDivision} onChange={(e) => set('requesterDivision', e.target.value)} /></Field>
          <Field label="Priority"><Select value={form.priority} onChange={(e) => set('priority', e.target.value)}>{COMM_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</Select></Field>
          <Field label="Building"><Select value={form.building} onChange={(e) => set('building', e.target.value)}><option value="">Select building</option>{(lists?.buildings || []).map((building) => <option key={building}>{building}</option>)}</Select></Field>
          <Field label="Location"><Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Area / room / zone" /></Field>
          <Field label="Event / Activity"><Input value={form.eventActivity} onChange={(e) => set('eventActivity', e.target.value)} /></Field>
        </div>
        <Field label="Description" required><Textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What was requested or reported?" /></Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Assigned To / @Tagged Staff"><Select value={form.assignedTo} onChange={(e) => set('assignedTo', e.target.value)}><option value="">Unassigned</option>{staffAccounts.filter((staff) => staff.active).map((staff) => <option key={staff.id} value={staff.fullName}>{staff.fullName}</option>)}</Select></Field>
          <Field label="Status"><Select value={form.status} onChange={(e) => setStatus(e.target.value)}>{COMM_STATUSES.map((status) => <option key={status}>{status}</option>)}</Select></Field>
          <Field label="Completed Time"><Input type="datetime-local" value={form.completedTime} onChange={(e) => set('completedTime', e.target.value)} /></Field>
        </div>
        <Field label="Notes / Latest Result"><Textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Latest action, response, or next step" /></Field>
        {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
        <div className="flex gap-2 pt-1"><Button variant="ghost" onClick={onClose} className="flex-1">Cancel</Button><Button onClick={submit} disabled={!valid || saving} className="flex-1"><Plus size={15} /> {saving ? 'Saving…' : initial ? 'Save Changes' : 'Log Request'}</Button></div>
      </div>
    </Modal>
  );
}

export function CommunicationLog() {
  const {
    isStaff,
    commLog,
    lists,
    staffAccounts,
    currentUser,
    createCommEntry,
    updateCommEntry,
    deleteCommEntry,
    refreshCommLog,
  } = useApp();
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const filtered = useMemo(() => commLog.filter((entry) => {
    if (statusFilter && entry.status !== statusFilter) return false;
    if (priorityFilter && entry.priority !== priorityFilter) return false;
    if (!search.trim()) return true;
    const haystack = [entry.refNo, entry.requesterName, entry.requesterDivision, entry.building, entry.location, entry.eventActivity, entry.description, entry.assignedTo, entry.notes].join(' ').toLowerCase();
    return haystack.includes(search.trim().toLowerCase());
  }), [commLog, search, statusFilter, priorityFilter]);

  const counters = {
    total: commLog.length,
    open: commLog.filter((entry) => entry.status === 'Open' || entry.status === 'Pending Reply').length,
    progress: commLog.filter((entry) => entry.status === 'In Progress').length,
    resolved: commLog.filter((entry) => entry.status === 'Resolved').length,
    urgent: commLog.filter((entry) => (entry.priority === 'High' || entry.priority === 'Critical') && entry.status !== 'Resolved').length,
    unassigned: commLog.filter((entry) => !String(entry.assignedTo || '').trim() && entry.status !== 'Resolved').length,
  };

  const exportCsv = () => {
    const header = ['Ref #', 'Date & Time', 'Requester', 'Division', 'Channel', 'Building', 'Location', 'Event / Activity', 'Priority', 'Description', 'Assigned To', 'Status', 'Completed Time', 'Notes'];
    const rows = filtered.map((entry) => [entry.refNo, entry.dateTime ? formatDateTime(entry.dateTime) : '', entry.requesterName, entry.requesterDivision, entry.channel, entry.building, entry.location, entry.eventActivity, entry.priority, entry.description, entry.assignedTo, entry.status, entry.completedTime ? formatDateTime(entry.completedTime) : '', entry.notes].map(csvCell));
    const csv = [header.map(csvCell), ...rows].map((row) => row.join(',')).join('\r\n');
    // The leading BOM makes Excel read the file as UTF-8
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `LIC_Operations_Request_Log_${toDateTimeInput(new Date()).slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap"><div><h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2"><MessageSquare size={16} className="text-sky-300" /> Operations Request &amp; Action Log</h2><p className="text-xs text-slate-500 mt-1">One shared record for radio, WhatsApp, email, phone, and face-to-face requests.</p></div><div className="flex gap-2">{isStaff && <Button variant="primary" size="sm" onClick={() => setModal('new')}><Plus size={14} /> Log Request</Button>}<Button variant="ghost" size="sm" onClick={refreshCommLog}><RefreshCw size={13} /> Refresh</Button><Button variant="ghost" size="sm" onClick={exportCsv}><Download size={13} /> Export CSV</Button></div></div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Kpi icon={FileText} label="Total Logged" value={counters.total} />
        <Kpi icon={Clock} label="Open / Pending" value={counters.open} tone="amber" />
        <Kpi icon={Wrench} label="In Progress" value={counters.progress} tone="sky" />
        <Kpi icon={CheckCircle2} label="Resolved / Closed" value={counters.resolved} tone="emerald" />
        <Kpi icon={AlertTriangle} label="High / Critical" value={counters.urgent} tone="rose" />
        <Kpi icon={UserX} label="Unassigned" value={counters.unassigned} tone="violet" />
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px_180px] gap-2">
        <div className="relative min-w-0">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref, requester, location, event, description…" className="pl-8 text-xs py-1.5 w-full" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full text-xs py-1.5">
          <option value="">All Statuses</option>
          {COMM_STATUSES.map((status) => <option key={status}>{status}</option>)}
        </Select>
        <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-full text-xs py-1.5">
          <option value="">All Priorities</option>
          {COMM_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
        </Select>
      </div>
      {filtered.length === 0 ? <EmptyState icon={MessageSquare} title="No requests logged" subtitle="Log the next operational request to start the shared action history." action={isStaff ? <Button size="sm" onClick={() => setModal('new')}><Plus size={14} /> Log Request</Button> : undefined} /> : <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[1500px] text-xs"><thead className="bg-slate-900/95 text-slate-300 border-b border-slate-800"><tr className="text-left"><th className="px-3 py-2.5">Ref #</th><th className="px-3 py-2.5">Date &amp; Time</th><th className="px-3 py-2.5">Requester &amp; Division</th><th className="px-3 py-2.5">Channel</th><th className="px-3 py-2.5">Building / Location</th><th className="px-3 py-2.5">Event / Activity</th><th className="px-3 py-2.5">Priority</th><th className="px-3 py-2.5 min-w-[240px]">Description</th><th className="px-3 py-2.5">Assigned To / @Tagged Staff</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Completed Time</th><th className="px-3 py-2.5 min-w-[220px]">Notes / Latest Result</th><th className="px-3 py-2.5 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-800/70">{filtered.map((entry) => <tr key={entry.id} className="hover:bg-slate-800/35 align-top"><td className="px-3 py-2 font-mono text-sky-300 whitespace-nowrap">{entry.refNo}</td><td className="px-3 py-2 text-slate-400 whitespace-nowrap">{formatDateTime(entry.dateTime)}</td><td className="px-3 py-2 text-slate-200"><div>{entry.requesterName}</div><div className="text-slate-500">{entry.requesterDivision}</div></td><td className="px-3 py-2 text-slate-300 whitespace-nowrap">{entry.channel}</td><td className="px-3 py-2 text-slate-300"><div>{entry.building || '—'}</div><div className="text-slate-500">{entry.location || '—'}</div></td><td className="px-3 py-2 text-slate-300">{entry.eventActivity || '—'}</td><td className="px-3 py-2"><Badge className={entry.priority === 'Critical' || entry.priority === 'High' ? 'bg-rose-500/15 text-rose-300 border-rose-500/40' : 'bg-slate-800 text-slate-300 border-slate-700'}>{entry.priority}</Badge></td><td className="px-3 py-2 text-slate-300 whitespace-normal">{entry.description}</td><td className="px-3 py-2 text-sky-200">{entry.assignedTo ? `@${entry.assignedTo}` : 'Unassigned'}</td><td className="px-3 py-2"><Badge className={statusClasses[entry.status] || statusClasses.Open}>{entry.status}</Badge></td><td className="px-3 py-2 text-slate-400 whitespace-nowrap">{entry.completedTime ? formatDateTime(entry.completedTime) : '—'}</td><td className="px-3 py-2 text-slate-400 whitespace-normal">{entry.notes || '—'}</td><td className="px-3 py-2 text-right whitespace-nowrap">{isStaff && <><button onClick={() => setModal(entry)} className="p-1.5 text-slate-400 hover:text-sky-300" title="Edit"><Pencil size={13} /></button><button onClick={() => { if (confirm('Delete this request log?')) deleteCommEntry(entry.id); }} className="p-1.5 text-slate-500 hover:text-rose-400" title="Delete"><Trash2 size={13} /></button></>}</td></tr>)}</tbody></table></div></div>}
      {modal && <CommModal open initial={modal === 'new' ? null : modal} onClose={() => setModal(null)} onSubmit={(form) => modal === 'new' ? createCommEntry(form) : updateCommEntry(modal.id, form)} staffAccounts={staffAccounts} lists={lists} currentUser={currentUser} />}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-700 text-slate-100',
    amber: 'border-amber-500/30 text-amber-300',
    sky: 'border-sky-500/30 text-sky-300',
    emerald: 'border-emerald-500/30 text-emerald-300',
    rose: 'border-rose-500/30 text-rose-300',
    violet: 'border-violet-500/30 text-violet-300',
  };
  return (
    <div className={`rounded-xl border bg-slate-900/70 px-3 py-2.5 ${tones[tone]}`}>
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wide text-slate-500">
        <span>{label}</span>
        <Icon size={13} className="shrink-0" />
      </div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}