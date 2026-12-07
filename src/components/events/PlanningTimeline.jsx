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
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function eventPillClasses(eventName) {
  const ev = String(eventName || '').toLowerCase();
  if (ev.includes('f1')) return 'bg-rose-500/20 text-rose-200 border-rose-500/40';
  if (ev.includes('f4')) return 'bg-orange-500/20 text-orange-200 border-orange-500/40';
  if (ev.includes('moto')) return 'bg-purple-500/20 text-purple-200 border-purple-500/40';
  if (ev.includes('wec')) return 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40';
  if (ev.includes('kart')) return 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40';
  return 'bg-amber-500/20 text-amber-200 border-amber-500/40';
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtShortDayMonth(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[d.getMonth()];
  return `${dd}-${mmm}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d;
}

function TaskModal({ open, onClose, onSubmit, initial, allEvents }) {
  const { lists, buildingLocations, staffAccounts } = useApp();
  const [form, setForm] = useState(null);
  const [lastOpen, setLastOpen] = useState(false);

  if (open && !lastOpen) {
    setLastOpen(true);
    setForm(
      initial
        ? { ...initial }
        : {
            event: allEvents[0] || 'F1',
            description: '',
            building: '',
            location: '',
            unitNumber: '',
            scope: 'Electrical',
            priority: 'Medium',
            leadDays: 3,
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
  const valid = form.event.trim() && form.description.trim() && form.eventDate;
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
          <Field label="Event Name" required hint="Select or type any event (e.g. F1, F4, MotoGP)">
            <Input
              list="lic-event-options"
              value={form.event}
              onChange={(e) => set('event', e.target.value)}
              placeholder="e.g. F1, F4, MotoGP, WEC"
            />
            <datalist id="lic-event-options">
              {allEvents.map((ev) => (
                <option key={ev} value={ev} />
              ))}
            </datalist>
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
              onSubmit({ ...form, event: form.event.trim(), leadDays: Number(form.leadDays) || 0 });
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
  const [modal, setModal] = useState(null);
  const [prTask, setPrTask] = useState(null);

  const allEvents = useMemo(() => {
    const set = new Set(EVENT_NAMES);
    tasks.forEach((t) => {
      if (t.event && t.event.trim()) set.add(t.event.trim());
    });
    return Array.from(set);
  }, [tasks]);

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
    allEvents.forEach((ev) => {
      matrix[ev] = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
    });
    filtered.forEach((t) => {
      if (matrix[t.event]?.[t.status] !== undefined) matrix[t.event][t.status] += 1;
    });
    return matrix;
  }, [filtered, allEvents]);

  // Unified horizontal date window (capped at 120 days so scroll stays fast)
  const timelineDays = useMemo(() => {
    if (filtered.length === 0) return [];
    const dates = filtered.flatMap((t) => [t.prepStartDate, t.eventDate].filter(Boolean));
    if (dates.length === 0) return [];
    const min = dates.reduce((a, b) => (a < b ? a : b));
    const max = dates.reduce((a, b) => (a > b ? a : b));
    const start = addDays(min, -2);
    const end = addDays(max, 3);
    const days = [];
    for (let d = new Date(start); d <= end && days.length < 120; d.setDate(d.getDate() + 1)) {
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, [filtered]);

  // Active task count per date column (top counter row like Excel row 10)
  const dailyCounts = useMemo(() => {
    const counts = {};
    timelineDays.forEach((day) => {
      counts[day] = filtered.filter(
        (t) => (t.prepStartDate && t.prepStartDate <= day && day <= t.eventDate) || day === t.eventDate
      ).length;
    });
    return counts;
  }, [timelineDays, filtered]);

  return (
    <div className="space-y-3">
      {/* Top Excel-style Dashboard Strip: Filters + Event Status Summary + Legend */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Left: Filters & Add Task */}
        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              1. Timeline Period &amp; Filters ({filtered.length}/{tasks.length})
            </span>
            {!readOnly && (
              <Button variant="primary" size="sm" onClick={() => setModal('new')}>
                <Plus size={14} /> Add Event / Task
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <Select
              value={filters.event}
              onChange={(e) => onFilters({ ...filters, event: e.target.value })}
              className="text-xs py-1.5"
            >
              <option value="">All Events</option>
              {allEvents.map((ev) => (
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
              <option value="">All Dates</option>
              <option value="month">This Month</option>
              <option value="quarter">This Quarter</option>
              <option value="year">This Year</option>
            </Select>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFilters({ event: '', scope: '', priority: '', status: '', period: '' })}
              className="text-xs"
            >
              Reset Filters
            </Button>
          </div>
        </div>

        {/* Middle: Event Status Summary Matrix */}
        <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr className="text-left">
                <th className="px-2 py-1 font-semibold text-sky-300">Event</th>
                {TASK_STATUSES.map((s) => (
                  <th key={s} className="px-1.5 py-1 font-medium text-center">
                    {s}
                  </th>
                ))}
                <th className="px-2 py-1 font-semibold text-center text-slate-200">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {allEvents.map((ev) => {
                const row = summary[ev] || {};
                const total = Object.values(row).reduce((a, b) => a + b, 0);
                return (
                  <tr key={ev} className="hover:bg-slate-800/30">
                    <td className="px-2 py-1">
                      <Badge className={eventPillClasses(ev)}>{ev}</Badge>
                    </td>
                    {TASK_STATUSES.map((s) => (
                      <td key={s} className="px-1.5 py-1 text-center">
                        {row[s] ? (
                          <span className="font-semibold text-slate-100">{row[s]}</span>
                        ) : (
                          <span className="text-slate-600">0</span>
                        )}
                      </td>
                    ))}
                    <td className="px-2 py-1 text-center font-bold text-sky-300">{total}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right: Excel-Style Legend & Grand Total */}
        <div className="xl:col-span-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 flex flex-col justify-between gap-2 text-xs">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Legend
            </div>
            <div className="rounded bg-amber-400 text-slate-950 font-bold text-[11px] px-2.5 py-1 text-center">
              Event Name = Prep / Setup
            </div>
            <div className="rounded bg-sky-500 text-white font-bold text-[11px] px-2.5 py-1 text-center">
              Event Name = Event Day
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-1.5 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">ALL TOTAL</span>
            <span className="text-base font-bold text-sky-300">{filtered.length}</span>
          </div>
        </div>
      </div>

      {/* Unified Excel Master Schedule + Frozen Left Columns & Sliding Right Calendar Timeline */}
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
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-x-auto shadow-xl">
          <table className="w-full text-xs border-collapse min-w-max">
            <thead>
              {/* Row 1: Group Banner + Daily Active Task Counter (Excel Row 10) */}
              <tr className="bg-slate-900 text-slate-300 border-b border-slate-800">
                <th
                  colSpan={readOnly ? 10 : 11}
                  className="sticky left-0 z-30 bg-slate-900 px-3 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-sky-300 border-r-2 border-slate-700 shadow-[4px_0_12px_rgba(2,6,23,0.85)]"
                >
                  Master Schedule &amp; Daily Timeline Matrix
                </th>
                {timelineDays.map((day) => (
                  <th
                    key={`cnt-${day}`}
                    className="px-1 py-1 text-center font-mono text-[10px] font-semibold text-slate-300 bg-slate-900/80 border-l border-slate-800/80 min-w-[56px]"
                    title={`${dailyCounts[day]} active task(s) on ${fmtShortDayMonth(day)}`}
                  >
                    {dailyCounts[day]}
                  </th>
                ))}
              </tr>

              {/* Row 2: Column Headers (Frozen Left Master Schedule Columns + Sliding Date Headers) */}
              <tr className="bg-slate-900/95 text-slate-300 border-b border-slate-700">
                <th className="sticky left-0 z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[78px] min-w-[78px] max-w-[78px]">
                  Task ID
                </th>
                <th className="sticky left-[78px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[88px] min-w-[88px] max-w-[88px]">
                  Event
                </th>
                <th className="sticky left-[166px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[220px] min-w-[220px] max-w-[220px]">
                  Task / Activity
                </th>
                <th className="sticky left-[386px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[140px] min-w-[140px] max-w-[140px]">
                  Location
                </th>
                <th className="sticky left-[526px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[96px] min-w-[96px] max-w-[96px]">
                  Scope
                </th>
                <th className="sticky left-[622px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[84px] min-w-[84px] max-w-[84px]">
                  Priority
                </th>
                <th className="sticky left-[706px] z-30 bg-slate-900 px-2 py-2 text-center font-semibold w-[60px] min-w-[60px] max-w-[60px]">
                  Lead
                </th>
                <th className="sticky left-[766px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[100px] min-w-[100px] max-w-[100px]">
                  Prep Start
                </th>
                <th className="sticky left-[866px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[100px] min-w-[100px] max-w-[100px]">
                  Event Date
                </th>
                <th
                  className={`sticky left-[966px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[105px] min-w-[105px] max-w-[105px] ${
                    readOnly ? 'border-r-2 border-slate-700 shadow-[4px_0_12px_rgba(2,6,23,0.85)]' : ''
                  }`}
                >
                  Status
                </th>
                {!readOnly && (
                  <th className="sticky left-[1071px] z-30 bg-slate-900 px-2.5 py-2 text-left font-semibold w-[96px] min-w-[96px] max-w-[96px] border-r-2 border-slate-700 shadow-[4px_0_12px_rgba(2,6,23,0.85)]">
                    Actions
                  </th>
                )}
                {timelineDays.map((day) => {
                  const d = new Date(`${day}T00:00:00`);
                  const isWeekend = d.getDay() === 5 || d.getDay() === 6;
                  return (
                    <th
                      key={day}
                      className={`px-1 py-2 text-center font-semibold text-[10px] border-l border-slate-800 min-w-[56px] whitespace-nowrap ${
                        isWeekend ? 'bg-slate-800/90 text-amber-200/80' : 'bg-slate-900 text-slate-300'
                      }`}
                    >
                      {fmtShortDayMonth(day)}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((t) => {
                const linkedPr = procurementRequests.find((p) => p.taskId === t.id);
                return (
                  <tr key={t.id} className="group hover:bg-slate-900/70">
                    {/* Frozen Master Schedule Columns on the Left (Opaque bg-slate-950 so timeline slides cleanly underneath) */}
                    <td className="sticky left-0 z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 font-mono text-sky-300 whitespace-nowrap w-[78px] min-w-[78px] max-w-[78px]">
                      {t.ref}
                    </td>
                    <td className="sticky left-[78px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 whitespace-nowrap w-[88px] min-w-[88px] max-w-[88px]">
                      <Badge className={eventPillClasses(t.event)}>{t.event}</Badge>
                    </td>
                    <td
                      className="sticky left-[166px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 text-slate-200 w-[220px] min-w-[220px] max-w-[220px] truncate"
                      title={`${t.description}${t.assignedTech ? ` · Tech: ${t.assignedTech}` : ''}`}
                    >
                      {t.description}
                      {linkedPr && (
                        <span className="ml-1 inline-flex items-center text-[10px] text-emerald-300">
                          <Link2 size={10} /> {linkedPr.prNumber}
                        </span>
                      )}
                    </td>
                    <td
                      className="sticky left-[386px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 text-slate-400 w-[140px] min-w-[140px] max-w-[140px] truncate"
                      title={[t.building, t.location, t.unitNumber].filter(Boolean).join(' · ')}
                    >
                      {[t.building, t.location, t.unitNumber].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="sticky left-[526px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 text-slate-300 whitespace-nowrap w-[96px] min-w-[96px] max-w-[96px] truncate">
                      {t.scope}
                    </td>
                    <td className="sticky left-[622px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 whitespace-nowrap w-[84px] min-w-[84px] max-w-[84px]">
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
                    <td className="sticky left-[706px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2 py-2 text-center text-slate-300 whitespace-nowrap w-[60px] min-w-[60px] max-w-[60px]">
                      {t.leadDays}d
                    </td>
                    <td className="sticky left-[766px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 text-slate-300 whitespace-nowrap w-[100px] min-w-[100px] max-w-[100px]">
                      {fmtDate(t.prepStartDate)}
                    </td>
                    <td className="sticky left-[866px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 text-slate-300 whitespace-nowrap w-[100px] min-w-[100px] max-w-[100px]">
                      {fmtDate(t.eventDate)}
                    </td>
                    <td
                      className={`sticky left-[966px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2.5 py-2 whitespace-nowrap w-[105px] min-w-[105px] max-w-[105px] ${
                        readOnly ? 'border-r-2 border-slate-700 shadow-[4px_0_12px_rgba(2,6,23,0.85)]' : ''
                      }`}
                    >
                      <Badge className={taskStatusClasses(t.status)}>{t.status}</Badge>
                    </td>
                    {!readOnly && (
                      <td className="sticky left-[1071px] z-20 bg-slate-950 group-hover:bg-slate-900 px-2 py-2 whitespace-nowrap w-[96px] min-w-[96px] max-w-[96px] border-r-2 border-slate-700 shadow-[4px_0_12px_rgba(2,6,23,0.85)]">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setModal(t)}
                            className="px-1.5 py-0.5 rounded text-[11px] text-slate-300 hover:text-sky-300 hover:bg-sky-500/10"
                          >
                            Edit
                          </button>
                          {t.status === 'Procurement' && !linkedPr && onLinkProcurement && (
                            <button
                              onClick={() => setPrTask(t)}
                              className="px-1.5 py-0.5 rounded text-[11px] text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-0.5"
                              title="Link Procurement Request"
                            >
                              <ShoppingCart size={10} /> PR
                            </button>
                          )}
                          <button
                            onClick={() => {
                              if (confirm(`Delete ${t.ref}?`)) onDeleteTask(t.id);
                            }}
                            className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                            title="Delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    )}

                    {/* Sliding Daily Timeline Columns (z-10, slides cleanly under the z-20 frozen master schedule) */}
                    {timelineDays.map((day) => {
                      const isEventDay = day === t.eventDate;
                      const isSetup = Boolean(t.prepStartDate) && t.prepStartDate <= day && day < t.eventDate;
                      const done = t.status === 'Close';
                      return (
                        <td
                          key={day}
                          className="relative z-10 px-1 py-1.5 text-center border-l border-slate-800/70 min-w-[56px]"
                        >
                          {isEventDay ? (
                            <span
                              className="inline-block w-full rounded bg-sky-500 text-white text-[9px] font-bold px-1 py-0.5 truncate shadow-sm"
                              title={`${t.event} — Event Day (${fmtShortDayMonth(day)})`}
                            >
                              {t.event}
                            </span>
                          ) : isSetup ? (
                            <span
                              className={`inline-block w-full rounded text-[9px] font-bold px-1 py-0.5 truncate ${
                                done
                                  ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-500/40'
                                  : 'bg-amber-400 text-slate-950'
                              }`}
                              title={`${t.event} — Prep / Setup (${fmtShortDayMonth(day)})`}
                            >
                              {t.event}
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TaskModal
        open={Boolean(modal)}
        initial={modal === 'new' ? null : modal}
        allEvents={allEvents}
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
