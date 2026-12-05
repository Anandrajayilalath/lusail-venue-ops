import { useMemo, useState } from 'react';
import { Plus, Trash2, Link2, ShoppingCart } from 'lucide-react';
import { Modal, Field, Input, Select, Textarea, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';
import {
  EVENT_NAMES,
  TASK_STATUSES,
  computePrepStart,
} from '@/services/eventService';
import { PrModal } from '@/components/events/ProcurementRequests';

const SCOPES = ['Electrical', 'HVAC', 'Carpentry', 'Fabrication', 'Plumbing', 'Civil', 'Mechanical', 'Landscape'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function taskStatusClasses(status) {
  switch (status) {
    case 'Close':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'Ongoing':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/40';
    case 'Procurement':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
    case 'On Hold':
      return 'bg-slate-500/15 text-slate-300 border-slate-500/40';
    case 'Delayed':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d;
}

// Horizontal daily calendar around the earliest prep start / event dates.
function DailyCalendarGrid({ tasks }) {
  const window = useMemo(() => {
    if (tasks.length === 0) return null;
    const dates = tasks.flatMap((t) => [t.prepStartDate, t.eventDate].filter(Boolean));
    if (dates.length === 0) return null;
    const min = dates.reduce((a, b) => (a < b ? a : b));
    const max = dates.reduce((a, b) => (a > b ? a : b));
    const start = addDays(min, -2);
    const end = addDays(max, 2);
    const days = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, [tasks]);

  if (!window || window.length > 90) {
    return (
      <p className="text-[11px] text-slate-500 px-1">
        {window ? 'Timeline too wide to display (over 90 days span).' : 'No dates scheduled yet.'}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="text-[10px] min-w-max">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-slate-900/95 px-2 py-1 text-left text-slate-400 min-w-[160px]">
              Task
            </th>
            {window.map((day) => {
              const d = new Date(day);
              const isWeekend = d.getDay() === 5 || d.getDay() === 6;
              return (
                <th
                  key={day}
                  className={`px-1 py-1 font-normal text-slate-500 text-center ${isWeekend ? 'bg-slate-900/60' : ''}`}
                >
                  <div>{DAYS_SHORT[d.getDay()]}</div>
                  <div className="text-slate-400">{d.getDate()}</div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id}>
              <td className="sticky left-0 z-10 bg-slate-900/95 px-2 py-1 text-slate-300 whitespace-nowrap max-w-[160px] truncate" title={`${t.ref} — ${t.description}`}>
                {t.ref} · {t.event}
              </td>
              {window.map((day) => {
                const isSetup = t.prepStartDate <= day && day < t.eventDate && t.status !== 'Close';
                const isEventDay = day === t.eventDate;
                const done = t.status === 'Close';
                return (
                  <td key={day} className="px-0.5 py-1 text-center">
                    {isEventDay ? (
                      <span
                        className="inline-block w-5 h-5 rounded bg-sky-500 text-white text-[8px] font-bold leading-5"
                        title="Event day"
                      >
                        E
                      </span>
                    ) : isSetup ? (
                      <span
                        className={`inline-block w-5 h-5 rounded text-[8px] font-bold leading-5 ${
                          done ? 'bg-emerald-500/30 text-emerald-200' : 'bg-amber-400/80 text-slate-900'
                        }`}
                        title={done ? 'Setup (completed)' : 'Setup day'}
                      >
                        S
                      </span>
                    ) : (
                      <span className="inline-block w-5 h-5" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TaskModal({ open, onClose, onSubmit, initial }) {
  const { lists, buildingLocations, staffAccounts } = useApp();
  const [form, setForm] = useState(null);
  const [lastOpen, setLastOpen] = useState(false);

  if (open && !lastOpen) {
    setLastOpen(true);
    setForm(
      initial
        ? { ...initial }
        : {
            event: 'F1',
            description: '',
            building: '',
            location: '',
            unitNumber: '',
            scope: 'Electrical',
            priority: 'Medium',
            leadDays: 7,
            eventDate: '',
            status: 'Open',
            assignedTech: '',
          }
    );
  }
  if (!open && lastOpen) setLastOpen(false);
  if (!open || !form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const prepStart = computePrepStart(form.eventDate, form.leadDays);
  const valid = form.description.trim() && form.eventDate;
  const mappedLocations = buildingLocations[form.building] || lists.locations;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Task' : 'Add Planning Task'}
      subtitle="Event preparation timeline entry"
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Event" required>
            <Select value={form.event} onChange={(e) => set('event', e.target.value)}>
              {EVENT_NAMES.map((ev) => (
                <option key={ev}>{ev}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set('status', e.target.value)}>
              {TASK_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Task / Activity Description" required>
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="e.g. Install overlay power distribution in paddock"
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="1. Building / Area">
            <Select
              value={form.building}
              onChange={(e) => {
                set('building', e.target.value);
                set('location', '');
                set('unitNumber', '');
              }}
            >
              <option value="">Select building</option>
              {lists.buildings.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="2. Location">
            <Select
              value={form.location}
              onChange={(e) => {
                set('location', e.target.value);
                set('unitNumber', '');
              }}
            >
              <option value="">Select location</option>
              {mappedLocations.map((l) => (
                <option key={l}>{l}</option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          <Field label="3. Unit Number / Letter">
            <Input
              value={form.unitNumber}
              onChange={(e) => set('unitNumber', e.target.value)}
              placeholder="e.g. Garage 12, Villa 03"
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Scope">
            <Select value={form.scope} onChange={(e) => set('scope', e.target.value)}>
              {SCOPES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set('priority', e.target.value)}>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Lead Days" hint="Days of prep needed before the event">
            <Input
              type="number"
              min="0"
              value={form.leadDays}
              onChange={(e) => set('leadDays', e.target.value)}
            />
          </Field>
          <Field label="Event Date" required>
            <Input
              type="date"
              value={form.eventDate}
              onChange={(e) => set('eventDate', e.target.value)}
            />
          </Field>
        </div>
        <Field label="Assigned Technician" hint="Receives upcoming-task email reminders">
          <Select value={form.assignedTech || ''} onChange={(e) => set('assignedTech', e.target.value)}>
            <option value="">— Select technician —</option>
            {staffAccounts
              .filter((a) => a.active && a.role === 'Technician')
              .map((t) => (
                <option key={t.id} value={t.fullName}>
                  {t.fullName}
                </option>
              ))}
          </Select>
        </Field>
        {prepStart && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
            Prep starts <strong>{fmtDate(prepStart)}</strong> (event date minus{' '}
            {form.leadDays} lead days)
          </div>
        )}
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSubmit({ ...form, leadDays: Number(form.leadDays) || 0 });
              onClose();
            }}
            disabled={!valid}
            className="flex-1"
          >
            <Plus size={15} /> {initial ? 'Save' : 'Add Task'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PlanningTimeline({
  tasks,
  filters,
  onFilters,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  procurementRequests,
  onLinkProcurement,
  readOnly = false,
}) {
  const [modal, setModal] = useState(null); // null | 'new' | task object
  const [prTask, setPrTask] = useState(null); // task getting a linked PR

  const filtered = tasks.filter((t) => {
    if (filters.event && t.event !== filters.event) return false;
    if (filters.scope && t.scope !== filters.scope) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (filters.period) {
      const d = t.eventDate ? new Date(t.eventDate) : null;
      if (!d || Number.isNaN(d.getTime())) return false;
      if (filters.period === 'month') {
        const now = new Date();
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
      } else if (filters.period === 'quarter') {
        const now = new Date();
        if (Math.floor(d.getMonth() / 3) !== Math.floor(now.getMonth() / 3)) return false;
      } else if (filters.period === 'year') {
        if (d.getFullYear() !== new Date().getFullYear()) return false;
      }
    }
    return true;
  });

  // Summary matrix: tasks per event per status
  const summary = useMemo(() => {
    const matrix = {};
    EVENT_NAMES.forEach((ev) => {
      matrix[ev] = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
    });
    filtered.forEach((t) => {
      if (matrix[t.event]?.[t.status] !== undefined) matrix[t.event][t.status] += 1;
    });
    return matrix;
  }, [filtered]);

  return (
    <div className="space-y-3">
      {/* filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <Select
            value={filters.event}
            onChange={(e) => onFilters({ ...filters, event: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Events</option>
            {EVENT_NAMES.map((ev) => (
              <option key={ev}>{ev}</option>
            ))}
          </Select>
          <Select
            value={filters.scope}
            onChange={(e) => onFilters({ ...filters, scope: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Scopes</option>
            {SCOPES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select
            value={filters.priority}
            onChange={(e) => onFilters({ ...filters, priority: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => onFilters({ ...filters, status: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select
            value={filters.period}
            onChange={(e) => onFilters({ ...filters, period: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Periods</option>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
          </Select>
          {!readOnly && (
            <Button variant="primary" size="sm" onClick={() => setModal('new')}>
              <Plus size={14} /> Add Task
            </Button>
          )}
        </div>
      </div>

      {/* summary matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 overflow-x-auto">
        <table className="w-full text-xs min-w-[640px]">
          <thead className="text-slate-400">
            <tr className="text-left">
              <th className="px-2 py-1.5 font-medium">Event</th>
              {TASK_STATUSES.map((s) => (
                <th key={s} className="px-2 py-1.5 font-medium text-center">
                  {s}
                </th>
              ))}
              <th className="px-2 py-1.5 font-medium text-center">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {EVENT_NAMES.map((ev) => {
              const row = summary[ev];
              const total = Object.values(row).reduce((a, b) => a + b, 0);
              return (
                <tr key={ev} className="hover:bg-slate-800/30">
                  <td className="px-2 py-1.5 font-medium text-slate-200">{ev}</td>
                  {TASK_STATUSES.map((s) => (
                    <td key={s} className="px-2 py-1.5 text-center">
                      {row[s] ? (
                        <Badge className={taskStatusClasses(s)}>{row[s]}</Badge>
                      ) : (
                        <span className="text-slate-600">0</span>
                      )}
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-center font-semibold text-slate-300">{total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* master schedule table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="No planning tasks"
          subtitle="Add your first event preparation task, or adjust the filters."
          action={
            !readOnly && (
              <Button variant="primary" size="sm" onClick={() => setModal('new')}>
                <Plus size={14} /> Add Task
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-xs min-w-[1250px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">Task ID</th>
                <th className="px-3 py-2 font-medium">Event</th>
                <th className="px-3 py-2 font-medium">Task / Activity</th>
                <th className="px-3 py-2 font-medium">Building / Location</th>
                <th className="px-3 py-2 font-medium">Scope</th>
                <th className="px-3 py-2 font-medium">Priority</th>
                <th className="px-3 py-2 font-medium">Lead Days</th>
                <th className="px-3 py-2 font-medium">Prep Start</th>
                <th className="px-3 py-2 font-medium">Event Date</th>
                <th className="px-3 py-2 font-medium">Status</th>
                {!readOnly && <th className="px-3 py-2 font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((t) => {
                const linkedPr = procurementRequests.find((p) => p.taskId === t.id);
                return (
                  <tr key={t.id} className="hover:bg-slate-800/30">
                    <td className="px-3 py-2 font-mono text-sky-300">{t.ref}</td>
                    <td className="px-3 py-2 text-slate-200">{t.event}</td>
                    <td className="px-3 py-2 text-slate-300 max-w-[220px] truncate" title={t.description}>
                      {t.description}
                      {linkedPr && (
                        <span className="ml-1.5 inline-flex items-center text-[10px] text-emerald-300">
                          <Link2 size={10} /> {linkedPr.prNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-400 max-w-[160px] truncate">
                      {[t.building, t.location, t.unitNumber].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-400">{t.scope}</td>
                    <td className="px-3 py-2">
                      <Badge
                        className={
                          t.priority === 'Critical'
                            ? 'bg-red-500/15 text-red-300 border-red-500/40'
                            : t.priority === 'High'
                              ? 'bg-orange-500/15 text-orange-300 border-orange-500/40'
                              : t.priority === 'Medium'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                                : 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                        }
                      >
                        {t.priority}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-slate-300">{t.leadDays}</td>
                    <td className="px-3 py-2 text-slate-300">{fmtDate(t.prepStartDate)}</td>
                    <td className="px-3 py-2 text-slate-300">{fmtDate(t.eventDate)}</td>
                    <td className="px-3 py-2">
                      <Badge className={taskStatusClasses(t.status)}>{t.status}</Badge>
                    </td>
                    {!readOnly && (
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setModal(t)}
                            className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                          >
                            Edit
                          </button>
                          {t.status === 'Procurement' && !linkedPr && onLinkProcurement && (
                            <button
                              onClick={() => setPrTask(t)}
                              className="px-2 py-1 rounded text-[11px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                              title="Link or create a Procurement Request for this task"
                            >
                              <ShoppingCart size={11} /> PR
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (confirm(`Delete ${t.ref}?`)) onDeleteTask(t.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* daily timeline grid */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="flex items-center gap-3 mb-2 text-[11px] text-slate-400">
          <span className="font-medium">Daily Timeline</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-amber-400/80" /> Setup day
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-sky-500" /> Event day
          </span>
        </div>
        <DailyCalendarGrid tasks={filtered} />
      </div>

      <TaskModal
        open={Boolean(modal)}
        initial={modal === 'new' ? null : modal}
        onClose={() => setModal(null)}
        onSubmit={(form) => (modal === 'new' ? onCreateTask(form) : onUpdateTask(modal.id, form))}
      />

      {prTask && (
        <PrModal
          open
          linkMode
          tasks={[prTask]}
          onClose={() => setPrTask(null)}
          onSubmit={(form) => {
            onLinkProcurement(prTask.id, { ...form, taskId: prTask.id });
            setPrTask(null);
          }}
        />
      )}
    </div>
  );
}
