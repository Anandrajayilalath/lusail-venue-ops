import { useMemo, useState } from 'react';
import { Plus, Trash2, Link2, Search } from 'lucide-react';
import { Modal, Field, Input, Select, Textarea, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { EVENT_NAMES, PR_STATUSES, PR_CATEGORIES, PR_STAGES } from '@/services/eventService';

function prStatusClasses(status) {
  switch (status) {
    case 'Closed':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'Ongoing':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/40';
    case 'On Hold':
      return 'bg-slate-500/15 text-slate-300 border-slate-500/40';
    case 'Delayed':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
}

function fmtQar(value) {
  return new Intl.NumberFormat('en-QA', { maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function PrModal({ open, onClose, onSubmit, initial, tasks, linkMode }) {
  const [form, setForm] = useState(null);
  const [lastOpen, setLastOpen] = useState(false);

  if (open && !lastOpen) {
    setLastOpen(true);
    setForm(
      initial
        ? { ...initial }
        : {
            prNumber: `PR-${String(Date.now()).slice(-4)}`,
            requestDate: new Date().toISOString().slice(0, 10),
            event: 'F1',
            description: '',
            category: 'Material',
            status: 'Open',
            stage: 'PR Raised',
            costQar: 0,
            poRef: '',
            taskId: null,
          }
    );
  }
  if (!open && lastOpen) setLastOpen(false);
  if (!open || !form) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.description.trim() && form.event;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={linkMode ? 'Link Procurement Request' : initial ? 'Edit PR' : 'New Procurement Request'}
      subtitle={
        linkMode
          ? 'Create and link a PR to this planning task (status Procurement)'
          : 'Procurement tracker entry'
      }
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="PR Number" required>
            <Input value={form.prNumber} onChange={(e) => set('prNumber', e.target.value)} />
          </Field>
          <Field label="Request Date" required>
            <Input
              type="date"
              value={form.requestDate}
              onChange={(e) => set('requestDate', e.target.value)}
            />
          </Field>
          <Field label="Budget Event" required>
            <Select value={form.event} onChange={(e) => set('event', e.target.value)}>
              {EVENT_NAMES.map((ev) => (
                <option key={ev}>{ev}</option>
              ))}
              <option value="ALL">ALL</option>
            </Select>
          </Field>
        </div>
        <Field label="Request Description" required>
          <Textarea
            rows={2}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="What is being procured…"
          />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Category">
            <Select value={form.category} onChange={(e) => set('category', e.target.value)}>
              {PR_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set('status', e.target.value)}>
              {PR_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Current Stage">
            <Select value={form.stage} onChange={(e) => set('stage', e.target.value)}>
              {PR_STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Cost (QAR)">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.costQar}
              onChange={(e) => set('costQar', e.target.value)}
            />
          </Field>
          <Field label="PO Ref" hint="e.g. PO-2026-1102 / PowerTech">
            <Input value={form.poRef} onChange={(e) => set('poRef', e.target.value)} />
          </Field>
          {!linkMode && (
            <Field label="Linked Planning Task">
              <Select
                value={form.taskId || ''}
                onChange={(e) => set('taskId', e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">None</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ref} · {t.event} — {t.description.slice(0, 40)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
        <div className="flex gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSubmit({ ...form, costQar: Number(form.costQar) || 0 });
              onClose();
            }}
            disabled={!valid}
            className="flex-1"
          >
            <Plus size={15} /> {initial ? 'Save' : 'Create PR'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ProcurementRequests({
  requests,
  tasks,
  filters,
  onFilters,
  onCreate,
  onUpdate,
  onDelete,
  readOnly = false,
}) {
  const [modal, setModal] = useState(null); // null | 'new' | 'link' | pr object
  const [search, setSearch] = useState('');

  const filtered = requests.filter((p) => {
    if (filters.event && p.event !== filters.event && filters.event !== 'ALL') return false;
    if (filters.category && p.category !== filters.category) return false;
    if (filters.status && p.status !== filters.status) return false;
    if (filters.period) {
      const d = p.requestDate ? new Date(p.requestDate) : null;
      if (!d || Number.isNaN(d.getTime())) return false;
      const now = new Date();
      if (filters.period === 'monthly') {
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
      } else if (filters.period === 'quarterly') {
        if (
          Math.floor(d.getMonth() / 3) !== Math.floor(now.getMonth() / 3) ||
          d.getFullYear() !== now.getFullYear()
        )
          return false;
      } else if (filters.period === 'yearly') {
        if (d.getFullYear() !== now.getFullYear()) return false;
      }
    }
    if (search) {
      const q = search.toLowerCase();
      const hay = [p.prNumber, p.description, p.poRef, p.event].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Summary matrix: count + total QAR per event
  const summary = useMemo(() => {
    const map = {};
    EVENT_NAMES.concat('ALL').forEach((ev) => {
      map[ev] = { count: 0, cost: 0, closed: 0 };
    });
    filtered.forEach((p) => {
      if (!map[p.event]) return;
      map[p.event].count += 1;
      map[p.event].cost += p.costQar;
      if (p.status === 'Closed') map[p.event].closed += 1;
    });
    return map;
  }, [filtered]);

  const grandTotal = filtered.reduce((sum, p) => sum + p.costQar, 0);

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
            <option value="">All Budget Events</option>
            {EVENT_NAMES.map((ev) => (
              <option key={ev}>{ev}</option>
            ))}
            <option value="ALL">ALL</option>
          </Select>
          <Select
            value={filters.category}
            onChange={(e) => onFilters({ ...filters, category: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Categories</option>
            {PR_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => onFilters({ ...filters, status: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Statuses</option>
            {PR_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select
            value={filters.period}
            onChange={(e) => onFilters({ ...filters, period: e.target.value })}
            className="text-xs py-1.5"
          >
            <option value="">All Periods</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
          </Select>
          {!readOnly && (
            <Button variant="primary" size="sm" onClick={() => setModal('new')}>
              <Plus size={14} /> New PR
            </Button>
          )}
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PR / PO…"
              className="pl-8 text-xs py-1.5"
            />
          </div>
        </div>
      </div>

      {/* summary matrix */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 overflow-x-auto">
        <table className="w-full text-xs min-w-[640px]">
          <thead className="text-slate-400">
            <tr className="text-left">
              <th className="px-2 py-1.5 font-medium">Event</th>
              <th className="px-2 py-1.5 font-medium text-center">Requests</th>
              <th className="px-2 py-1.5 font-medium text-center">Closed</th>
              <th className="px-2 py-1.5 font-medium text-right">Total Period Cost (QAR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {EVENT_NAMES.concat('ALL').map((ev) => {
              const row = summary[ev];
              if (!row) return null;
              return (
                <tr key={ev} className="hover:bg-slate-800/30">
                  <td className="px-2 py-1.5 font-medium text-slate-200">{ev}</td>
                  <td className="px-2 py-1.5 text-center text-slate-300">{row.count}</td>
                  <td className="px-2 py-1.5 text-center text-emerald-300">{row.closed}</td>
                  <td className="px-2 py-1.5 text-right font-mono text-slate-200">
                    {fmtQar(row.cost)}
                  </td>
                </tr>
              );
            })}
            <tr className="bg-slate-900/80">
              <td className="px-2 py-1.5 font-semibold text-slate-100">Grand Total</td>
              <td className="px-2 py-1.5 text-center font-semibold text-slate-200">
                {filtered.length}
              </td>
              <td />
              <td className="px-2 py-1.5 text-right font-mono font-semibold text-emerald-300">
                {fmtQar(grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* procurement table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="No procurement requests"
          subtitle="Create your first PR, or adjust the filters."
          action={
            !readOnly && (
              <Button variant="primary" size="sm" onClick={() => setModal('new')}>
                <Plus size={14} /> New PR
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-xs min-w-[1250px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">PR Number</th>
                <th className="px-3 py-2 font-medium">Request Date</th>
                <th className="px-3 py-2 font-medium">Budget Event</th>
                <th className="px-3 py-2 font-medium">Description</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Current Stage</th>
                <th className="px-3 py-2 font-medium text-right">Cost (QAR)</th>
                <th className="px-3 py-2 font-medium">PO Ref</th>
                <th className="px-3 py-2 font-medium">Linked Task</th>
                {!readOnly && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((p) => {
                const linkedTask = tasks.find((t) => t.id === p.taskId);
                return (
                  <tr key={p.id} className="hover:bg-slate-800/30">
                    <td className="px-3 py-2 font-mono text-sky-300">{p.prNumber}</td>
                    <td className="px-3 py-2 text-slate-400">{fmtDate(p.requestDate)}</td>
                    <td className="px-3 py-2 text-slate-200">{p.event}</td>
                    <td className="px-3 py-2 text-slate-300 max-w-[220px] truncate" title={p.description}>
                      {p.description}
                    </td>
                    <td className="px-3 py-2 text-slate-400">{p.category}</td>
                    <td className="px-3 py-2">
                      <Badge className={prStatusClasses(p.status)}>{p.status}</Badge>
                    </td>
                    <td className="px-3 py-2 text-slate-300">{p.stage}</td>
                    <td className="px-3 py-2 text-right font-mono text-slate-200">
                      {fmtQar(p.costQar)}
                    </td>
                    <td className="px-3 py-2 text-slate-400 max-w-[140px] truncate">{p.poRef}</td>
                    <td className="px-3 py-2 text-slate-400">
                      {linkedTask ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Link2 size={11} /> {linkedTask.ref}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    {!readOnly && (
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setModal(p)}
                            className="px-2 py-1 rounded text-[11px] text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete ${p.prNumber}?`)) onDelete(p.id);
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

      <PrModal
        open={Boolean(modal)}
        linkMode={modal === 'link'}
        initial={modal === 'new' || modal === 'link' ? null : modal}
        tasks={tasks}
        onClose={() => setModal(null)}
        onSubmit={(form) => {
          if (modal === 'new' || modal === 'link') {
            onCreate(form);
          } else {
            onUpdate(modal.id, form);
          }
        }}
      />
    </div>
  );
}

export { PrModal };
