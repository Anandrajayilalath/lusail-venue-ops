import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ClipboardCheck,
  Send,
  Columns3,
  Rows3,
} from 'lucide-react';
import { Modal, Field, Input, Select, Textarea, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { PPM_FREQUENCIES } from '@/services/ppmService';
import { statusClasses, priorityClasses } from '@/utils/format';
import { useApp } from '@/context/AppContext';

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString(undefined, { month: 'short' })
);
const YEARS = [2026, 2027, 2028];

function dueQuarter(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return `Q${Math.floor(d.getMonth() / 3) + 1}`;
}

function dueMonth(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return MONTHS[d.getMonth()];
}

export function LogInspectionModal({ open, task, repeatCount, onClose, onSubmit, onCreateTicket }) {
  const [form, setForm] = useState(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // reset per open
  const key = task?.id || 0;
  const [lastKey, setLastKey] = useState(key);
  if (open && key !== lastKey) {
    setLastKey(key);
    setForm({
      inspectedBy: task?.assignedTech || '',
      inspectionDate: new Date().toISOString().slice(0, 10),
      inspectionTime: new Date().toTimeString().slice(0, 5),
      result: 'Pass',
      loggedIssue: '',
      woRef: '',
      assignedTo: task?.assignedTo || '',
      rectifiedBy: '',
      rectifiedDate: '',
      rectifiedTime: '',
      createTicket: false,
    });
  }
  if (!open || !form) return null;

  const failed = form.result !== 'Pass';

  const submit = () => {
    onSubmit({ ...form, task });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Inspection"
      subtitle={`${task?.building} · ${task?.location}${task?.locationNo ? ` (${task.locationNo})` : ''} · ${task?.item}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Inspected By" required>
            <Input
              value={form.inspectedBy}
              onChange={(e) => set('inspectedBy', e.target.value)}
              placeholder="Technician name"
            />
          </Field>
          <Field label="Inspection Date" required>
            <Input
              type="date"
              value={form.inspectionDate}
              onChange={(e) => set('inspectionDate', e.target.value)}
            />
          </Field>
          <Field label="Inspection Time" required>
            <Input
              type="time"
              value={form.inspectionTime}
              onChange={(e) => set('inspectionTime', e.target.value)}
            />
          </Field>
        </div>
        <Field label="Result" required>
          <div className="grid grid-cols-3 gap-2">
            {['Pass', 'Fail - Minor', 'Fail - Major'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => set('result', r)}
                className={`rounded-lg border px-2 py-2 text-xs font-medium transition ${
                  form.result === r
                    ? r === 'Pass'
                      ? 'bg-emerald-500 text-white border-emerald-400'
                      : 'bg-rose-500 text-white border-rose-400'
                    : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </Field>
        {failed && (
          <>
            <Field label="Logged Issue" required>
              <Textarea
                rows={2}
                value={form.loggedIssue}
                onChange={(e) => set('loggedIssue', e.target.value)}
                placeholder="What failed / defect observed…"
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Certificate / WO #">
                <Input
                  value={form.woRef}
                  onChange={(e) => set('woRef', e.target.value)}
                  placeholder="WO-2026-004"
                />
              </Field>
              <Field label="Assigned To">
                <Input
                  value={form.assignedTo}
                  onChange={(e) => set('assignedTo', e.target.value)}
                  placeholder="Team / vendor"
                />
              </Field>
              <Field label="Rectified By">
                <Input
                  value={form.rectifiedBy}
                  onChange={(e) => set('rectifiedBy', e.target.value)}
                  placeholder="Leave empty if still open"
                />
              </Field>
            </div>
            <label className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.createTicket}
                onChange={(e) => set('createTicket', e.target.checked)}
                className="h-4 w-4 accent-sky-500"
              />
              <span className="text-sm text-slate-200">
                Also create a linked ticket in Issues &amp; Observations
              </span>
            </label>
          </>
        )}
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!form.inspectedBy || (failed && !form.loggedIssue.trim())}
            className="flex-1"
          >
            <ClipboardCheck size={15} /> Save Inspection
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PpmRoadmap({
  tasks,
  inspections,
  filters,
  onCreateTask,
  onDeleteTask,
  onLogInspection,
}) {
  const [showMatrix, setShowMatrix] = useState(true);
  const [matrixView, setMatrixView] = useState('monthly');
  const [creating, setCreating] = useState(false);
  const [newTask, setNewTask] = useState({
    building: '',
    otherBuilding: '',
    floor: 'N/A (External / Single Level)',
    otherFloor: '',
    location: '',
    otherLocation: '',
    locationNo: '',
    room: '',
    scope: '',
    otherScope: '',
    item: '',
    focus: '',
    priority: 'Medium',
    checklist: '',
    frequency: 'Monthly',
    assignedTech: '',
    otherTech: '',
  });

  const repeatCounts = useMemo(() => {
    const map = {};
    inspections.forEach((i) => {
      if (i.taskId) map[i.taskId] = (map[i.taskId] || 0) + 1;
    });
    return map;
  }, [inspections]);

  const filtered = tasks.filter((t) => {
    if (filters.building && t.building !== filters.building) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (filters.quarter && dueQuarter(t.nextDueDate) !== filters.quarter) return false;
    if (filters.month && dueMonth(t.nextDueDate) !== filters.month) return false;
    if (filters.year && t.nextDueDate && !t.nextDueDate.startsWith(filters.year)) return false;
    return true;
  });

  // monthly / yearly matrix counts
  const matrix = useMemo(() => {
    if (matrixView === 'yearly') {
      const byYear = {};
      filtered.forEach((t) => {
        if (!t.nextDueDate) return;
        const y = t.nextDueDate.slice(0, 4);
        if (y) byYear[y] = (byYear[y] || 0) + 1;
      });
      return { months: null, years: byYear };
    }
    const months = new Array(12).fill(0);
    filtered.forEach((t) => {
      if (!t.nextDueDate) return;
      const d = new Date(t.nextDueDate);
      if (Number.isNaN(d.getTime())) return;
      months[d.getMonth()] += 1;
    });
    return { months, years: null };
  }, [filtered, matrixView]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus size={14} /> Schedule Inspection
        </Button>
        <Button
          variant={showMatrix ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setShowMatrix((s) => !s)}
        >
          {showMatrix ? <Rows3 size={14} /> : <Columns3 size={14} />}
          {showMatrix ? 'Hide Timeline Matrix' : 'Show Timeline Matrix'}
        </Button>
      </div>

      {/* timeline matrix */}
      {showMatrix && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 overflow-x-auto">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] font-medium text-slate-400">Timeline</span>
            <div className="flex gap-1">
              {['monthly', 'yearly'].map((v) => (
                <button
                  key={v}
                  onClick={() => setMatrixView(v)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium border transition ${
                    matrixView === v
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                      : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {v === 'monthly' ? 'Monthly (Jan–Dec)' : 'Yearly'}
                </button>
              ))}
            </div>
          </div>
          {matrixView === 'yearly' ? (
            <div className="flex gap-2 flex-wrap">
              {YEARS.concat(Object.keys(matrix.years).filter((y) => !YEARS.includes(y))).map(
                (year) => {
                  const count = matrix.years[year] || 0;
                  return (
                    <div
                      key={year}
                      className={`rounded-lg border px-3 py-2 text-center min-w-[72px] ${
                        count
                          ? 'border-sky-500/40 bg-sky-500/10'
                          : 'border-slate-800 bg-slate-900/60'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-200">{year}</div>
                      <div className="text-[10px] text-slate-400">{count} due</div>
                    </div>
                  );
                }
              )}
            </div>
          ) : (
            <div className="flex gap-1 min-w-max">
              {matrix.months.map((count, i) => (
                <div key={i} className="flex flex-col items-center w-9">
                  <div
                    className={`w-8 rounded-t ${count ? 'bg-sky-500/70' : 'bg-slate-800'}`}
                    style={{ height: `${6 + count * 8}px` }}
                    title={`${count} due`}
                  />
                  <span className="text-[9px] text-slate-500 mt-0.5">{MONTHS[i]}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* schedule table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No scheduled inspections"
          subtitle="Schedule an inspection or adjust the filters."
          action={
            <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
              <Plus size={14} /> Schedule Inspection
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-xs min-w-[1400px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">SL</th>
                <th className="px-3 py-2 font-medium">Building</th>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">No.</th>
                <th className="px-3 py-2 font-medium">Room / Area</th>
                <th className="px-3 py-2 font-medium">Item / Machinery</th>
                <th className="px-3 py-2 font-medium">Focus</th>
                <th className="px-3 py-2 font-medium">Rep.</th>
                <th className="px-3 py-2 font-medium">Priority</th>
                <th className="px-3 py-2 font-medium">Frequency</th>
                <th className="px-3 py-2 font-medium">Tech / Vendor</th>
                <th className="px-3 py-2 font-medium">Inspected By</th>
                <th className="px-3 py-2 font-medium">Inspection Date</th>
                <th className="px-3 py-2 font-medium">Next Due</th>
                <th className="px-3 py-2 font-medium">Month</th>
                <th className="px-3 py-2 font-medium">Qtr</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((t, idx) => (
                <tr key={t.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2 text-slate-200">{t.building}</td>
                  <td className="px-3 py-2 text-slate-300">{t.location}</td>
                  <td className="px-3 py-2 text-slate-400">{t.locationNo}</td>
                  <td className="px-3 py-2 text-slate-400">{t.room}</td>
                  <td className="px-3 py-2 text-slate-200">{t.item}</td>
                  <td className="px-3 py-2 text-slate-400 max-w-[140px] truncate" title={t.focus}>
                    {t.focus}
                  </td>
                  <td className="px-3 py-2">
                    {repeatCounts[t.id] > 1 ? (
                      <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/40">
                        {repeatCounts[t.id]}x
                      </Badge>
                    ) : (
                      <span className="text-slate-500">{repeatCounts[t.id] || 0}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Badge className={priorityClasses(t.priority)}>{t.priority}</Badge>
                  </td>
                  <td className="px-3 py-2 text-slate-300">{t.frequency}</td>
                  <td className="px-3 py-2 text-slate-400">{t.assignedTech}</td>
                  <td className="px-3 py-2 text-slate-400">{t.inspectedBy}</td>
                  <td className="px-3 py-2 text-slate-400">{t.inspectionDate}</td>
                  <td className="px-3 py-2 text-slate-300">{t.nextDueDate}</td>
                  <td className="px-3 py-2 text-slate-400">{dueMonth(t.nextDueDate)}</td>
                  <td className="px-3 py-2 text-slate-400">{dueQuarter(t.nextDueDate)}</td>
                  <td className="px-3 py-2">
                    <Badge className={statusClasses(t.status)}>{t.status}</Badge>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => onLogInspection(t)}
                        title="Log Inspection / Mark Complete"
                      >
                        <ClipboardCheck size={12} /> Log
                      </Button>
                      <button
                        onClick={() => onCreateTicket(t)}
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                        title="Send to Issues & Observations"
                      >
                        <Send size={13} />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm('Delete this scheduled inspection?')) onDeleteTask(t.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ScheduleModal
        open={creating}
        form={newTask}
        setForm={setNewTask}
        onClose={() => setCreating(false)}
        onSubmit={() => {
          const resolved = {
            ...newTask,
            building: newTask.building === 'Other' ? (newTask.otherBuilding || 'Other').trim() : newTask.building,
            floor: newTask.floor === 'Other' ? (newTask.otherFloor || 'N/A (External / Single Level)').trim() : newTask.floor,
            location: newTask.location === 'Other' ? (newTask.otherLocation || 'Other').trim() : newTask.location,
            scope: newTask.scope === 'Other' ? (newTask.otherScope || 'General').trim() : newTask.scope,
            assignedTech:
              newTask.assignedTech === 'Other' ? (newTask.otherTech || 'Unassigned').trim() : newTask.assignedTech,
          };
          onCreateTask(resolved);
          setCreating(false);
          setNewTask((f) => ({
            ...f,
            location: '',
            otherLocation: '',
            locationNo: '',
            room: '',
            item: '',
            focus: '',
          }));
        }}
      />
    </div>
  );
}

function ScheduleModal({ open, form, setForm, onClose, onSubmit }) {
  const { lists, staffAccounts } = useApp();
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.building && form.location && form.item.trim();

  const technicians = (staffAccounts || []).filter((a) => a.active && a.role === 'Technician');
  const buildings = lists?.buildings || [];
  const floors = lists?.floors || [];
  const locations = lists?.locations || [];
  const scopes = lists?.scopes || [];
  const owners = lists?.owners || [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Schedule Inspection"
      subtitle="Add a row to the PPM roadmap"
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Building / Area" required>
            <Select value={form.building} onChange={(e) => set('building', e.target.value)}>
              <option value="">Select building</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          {form.building === 'Other' && (
            <Field label="Specify Building" required>
              <Input
                value={form.building === 'Other' ? form.otherBuilding || '' : ''}
                onChange={(e) => set('otherBuilding', e.target.value)}
                placeholder="Type the building / area…"
              />
            </Field>
          )}
          <Field label="Floor / Level">
            <Select value={form.floor} onChange={(e) => set('floor', e.target.value)}>
              <option value="">Select floor</option>
              {floors.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          {form.floor === 'Other' && (
            <Field label="Specify Floor">
              <Input
                value={form.floor === 'Other' ? form.otherFloor || '' : ''}
                onChange={(e) => set('otherFloor', e.target.value)}
                placeholder="Type the floor / level…"
              />
            </Field>
          )}
          <Field label="Location" required>
            <Select value={form.location} onChange={(e) => set('location', e.target.value)}>
              <option value="">Select location</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          {form.location === 'Other' && (
            <Field label="Specify Location" required>
              <Input
                value={form.location === 'Other' ? form.otherLocation || '' : ''}
                onChange={(e) => set('otherLocation', e.target.value)}
                placeholder="Type the location…"
              />
            </Field>
          )}
          <Field label="Location No. / Letter">
            <Input value={form.locationNo} onChange={(e) => set('locationNo', e.target.value)} />
          </Field>
          <Field label="Room / Area">
            <Input value={form.room} onChange={(e) => set('room', e.target.value)} />
          </Field>
          <Field label="Scope">
            <Select value={form.scope} onChange={(e) => set('scope', e.target.value)}>
              <option value="">Select scope</option>
              {scopes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          {form.scope === 'Other' && (
            <Field label="Specify Scope">
              <Input
                value={form.scope === 'Other' ? form.otherScope || '' : ''}
                onChange={(e) => set('otherScope', e.target.value)}
                placeholder="Type the scope…"
              />
            </Field>
          )}
          <Field label="Item / Machinery" required>
            <Input value={form.item} onChange={(e) => set('item', e.target.value)} />
          </Field>
          <Field label="Issue / Inspection Focus">
            <Input value={form.focus} onChange={(e) => set('focus', e.target.value)} />
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => set('priority', e.target.value)}>
              {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Frequency">
            <Select value={form.frequency} onChange={(e) => set('frequency', e.target.value)}>
              {PPM_FREQUENCIES.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>
          <Field label="Checklist / Scope">
            <Input value={form.checklist} onChange={(e) => set('checklist', e.target.value)} />
          </Field>
          <Field label="Assigned Tech / Vendor">
            <Select value={form.assignedTech} onChange={(e) => set('assignedTech', e.target.value)}>
              <option value="">— Select technician / vendor —</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.fullName}>
                  {t.fullName}
                </option>
              ))}
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              <option value="Other">Other</option>
            </Select>
          </Field>
          {form.assignedTech === 'Other' && (
            <Field label="Specify Tech / Vendor">
              <Input
                value={form.assignedTech === 'Other' ? form.otherTech || '' : ''}
                onChange={(e) => set('otherTech', e.target.value)}
                placeholder="Type the technician / vendor name…"
              />
            </Field>
          )}
        </div>
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={!valid} className="flex-1">
            <Plus size={15} /> Schedule
          </Button>
        </div>
      </div>
    </Modal>
  );
}
