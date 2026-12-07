import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  Repeat,
  AlertTriangle,
  Wrench,
  Gauge,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button, Select } from '@/components/ui/Primitives';
import { CalendarView, ListCalendarToggle } from '@/components/ui/CalendarView';
import * as ppmService from '@/services/ppmService';
import { SAMPLE_PPM_ASSETS } from '@/data/ppmSampleAssets';
import { PpmRoadmap, LogInspectionModal } from '@/components/ppm/PpmRoadmap';
import { PpmAssetRegister } from '@/components/ppm/PpmAssetRegister';
import { PpmExecutionLog } from '@/components/ppm/PpmExecutionLog';
import { exportPpmWorkbook } from '@/utils/ppmExport';

const SUB_TABS = [
  { id: 'roadmap', label: 'PPM Roadmap & Schedule' },
  { id: 'assets', label: 'Asset Register' },
  { id: 'log', label: 'Execution & Rectification Log' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const YEARS = ['2026', '2027', '2028'];

const EMPTY_FILTERS = {
  building: '',
  quarter: '',
  month: '',
  year: '',
  priority: '',
  status: '',
};

function KpiCard({ icon: Icon, label, value, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-800 bg-slate-900/60 text-slate-200',
    sky: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    emerald: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    amber: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  };
  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <div className="flex items-center gap-1.5 text-[11px] opacity-80">
        <Icon size={12} /> {label}
      </div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

export function PpmAndInspections() {
  const { createIssue } = useApp();
  const [subTab, setSubTab] = useState('roadmap');
  const [view, setView] = useState('list');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [assets, setAssets] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [logTask, setLogTask] = useState(null);
  const [toast, setToast] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [a, t, i] = await Promise.all([
        ppmService.getPpmAssets(),
        ppmService.getPpmTasks(),
        ppmService.getPpmInspections(),
      ]);
      setAssets(a);
      setTasks(t);
      setInspections(i);
    } catch {
      setError('Could not load PPM data. Please refresh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ---- KPIs ----
  const kpis = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'Completed').length;
    const openPending = tasks.filter(
      (t) => t.status === 'Scheduled' || t.status === 'In Progress' || t.status === 'Overdue'
    ).length;
    const failKeys = inspections.filter((i) => i.result !== 'Pass');
    const repeated = failKeys.filter(
      (i) =>
        failKeys.filter(
          (f) => f.building === i.building && f.item === i.item && f.locationNo === i.locationNo
        ).length > 1
    ).length;
    const overdue = tasks.filter(
      (t) => t.status === 'Overdue' || t.status === 'Action Required'
    ).length;
    const rectified = inspections.filter((i) => i.woStatus === 'Closed').length;
    const completion = total ? Math.round((done / total) * 100) : 0;
    return { total, done, openPending, repeated, overdue, rectified, completion };
  }, [tasks, inspections]);

  // ---- actions ----
  const createTask = async (payload) => {
    try {
      const nextDue = ppmService.computeNextDue(null, payload.frequency);
      const created = await ppmService.createPpmTask({ ...payload, nextDueDate: nextDue });
      setTasks((ts) => [...ts, created]);
      showToast('Inspection scheduled.');
    } catch {
      setError('Could not schedule the inspection.');
    }
  };

  const deleteTask = async (id) => {
    try {
      await ppmService.deletePpmTask(id);
      setTasks((ts) => ts.filter((t) => t.id !== id));
      showToast('Scheduled inspection deleted.');
    } catch {
      setError('Could not delete the inspection.');
    }
  };

  const createAsset = async (payload) => {
    try {
      const created = await ppmService.createPpmAsset(payload);
      setAssets((a) => [...a, created]);
      showToast('Asset added to register.');
    } catch {
      setError('Could not add the asset.');
    }
  };

  const deleteAsset = async (id) => {
    try {
      await ppmService.deletePpmAsset(id);
      setAssets((a) => a.filter((x) => x.id !== id));
    } catch {
      setError('Could not delete the asset.');
    }
  };

  const importSamples = async () => {
    try {
      const created = await ppmService.importPpmAssets(SAMPLE_PPM_ASSETS);
      setAssets((a) => [...a, ...created]);
      showToast(`${created.length} sample assets loaded.`);
    } catch {
      setError('Could not load the sample assets.');
    }
  };

  const submitInspection = async (form) => {
    const task = form.task;
    const failed = form.result !== 'Pass';
    try {
      const log = await ppmService.createPpmInspection({
        taskId: task.id,
        building: task.building,
        floor: task.floor,
        location: task.location,
        locationNo: task.locationNo,
        room: task.room,
        scope: task.scope,
        item: task.item,
        loggedIssue: failed ? form.loggedIssue : '',
        repeatCount: inspections.filter((i) => i.taskId === task.id).length + 1,
        inspectedBy: form.inspectedBy,
        inspectionDate: form.inspectionDate,
        inspectionTime: form.inspectionTime,
        result: form.result,
        woRef: form.woRef,
        assignedTo: failed ? form.assignedTo : '',
        rectifiedBy: form.rectifiedBy,
        rectifiedDate: form.rectifiedDate,
        rectifiedTime: form.rectifiedTime,
        woStatus: form.rectifiedBy ? 'Closed' : failed ? 'Open' : 'Closed',
      });
      setInspections((l) => [log, ...l]);

      const nextDue = ppmService.computeNextDue(form.inspectionDate, task.frequency);
      const updated = await ppmService.updatePpmTask(task.id, {
        inspectedBy: form.inspectedBy,
        inspectionDate: form.inspectionDate,
        inspectionTime: form.inspectionTime,
        nextDueDate: nextDue,
        status: failed ? 'Action Required' : 'Completed',
        openClosed: failed ? 'Open' : 'Closed',
        assignedTo: failed ? form.assignedTo : '',
        rectifiedBy: form.rectifiedBy,
        rectifiedDate: form.rectifiedDate,
        rectifiedTime: form.rectifiedTime,
      });
      setTasks((ts) => ts.map((t) => (t.id === task.id ? updated : t)));

      if (failed && form.createTicket) {
        const ticket = await createIssue({
          building: task.building,
          floor: task.floor,
          location: task.location,
          unitNumber: task.locationNo,
          subLocation: task.room,
          itemName: task.item,
          scope: task.scope || 'Mechanical',
          description: `PPM failure: ${form.loggedIssue} (Inspected by ${form.inspectedBy}${form.woRef ? `, ${form.woRef}` : ''})`,
          priority: form.result === 'Fail - Major' ? 'Critical' : 'High',
          assignedOwner: task.assignedTo || task.assignedTech || 'MFMS / ASFM',
        });
        showToast(`Linked ticket ${ticket?.id || ''} created.`);
      } else {
        showToast('Inspection logged.');
      }
    } catch {
      setError('Could not save the inspection.');
    }
  };

  const closeWo = async (logId) => {
    try {
      await ppmService.updatePpmInspection(logId, {
        wo_status: 'Closed',
      });
      setInspections((l) => l.map((i) => (i.id === logId ? { ...i, woStatus: 'Closed' } : i)));
      showToast('Work order closed.');
    } catch {
      setError('Could not close the work order.');
    }
  };

  const updateInspection = async (logId, patch) => {
    try {
      const updated = await ppmService.updatePpmInspection(logId, patch);
      setInspections((l) =>
        l.map((i) => (i.id === logId ? updated || { ...i, ...patch } : i))
      );
      showToast('Inspection log updated.');
    } catch {
      setError('Could not update the log entry.');
    }
  };

  const deleteInspection = async (logId) => {
    try {
      await ppmService.deletePpmInspection(logId);
      setInspections((l) => l.filter((i) => i.id !== logId));
      showToast('Log entry deleted.');
    } catch {
      setError('Could not delete the log entry.');
    }
  };

  const buildings = Array.from(new Set([...assets.map((a) => a.building), ...tasks.map((t) => t.building)])).sort();

  return (
    <div className="space-y-4">
      {/* KPI header */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        <KpiCard icon={ClipboardList} label="Total Tasks" value={kpis.total} />
        <KpiCard icon={CheckCircle2} label="Inspections Done" value={kpis.done} tone="sky" />
        <KpiCard icon={Clock} label="Open / Pending" value={kpis.openPending} tone="amber" />
        <KpiCard icon={Repeat} label="Repeated Issues (>1)" value={kpis.repeated} tone="amber" />
        <KpiCard icon={AlertTriangle} label="Overdue / Action Req." value={kpis.overdue} tone="rose" />
        <KpiCard icon={Wrench} label="Rectified Issues" value={kpis.rectified} tone="emerald" />
        <KpiCard icon={Gauge} label="Completion %" value={`${kpis.completion}%`} tone="emerald" />
      </div>

      {/* filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <Select
            value={filters.building}
            onChange={(e) => setFilters((f) => ({ ...f, building: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Buildings</option>
            {buildings.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Select>
          <Select
            value={filters.quarter}
            onChange={(e) => setFilters((f) => ({ ...f, quarter: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Quarters</option>
            {QUARTERS.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </Select>
          <Select
            value={filters.month}
            onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Months</option>
            {MONTHS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
          <Select
            value={filters.year}
            onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Years</option>
            {YEARS.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </Select>
          <Select
            value={filters.priority}
            onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Priorities</option>
            {['Low', 'Medium', 'High', 'Critical'].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className="text-xs py-1.5"
          >
            <option value="">All Statuses</option>
            {ppmService.PPM_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilters(EMPTY_FILTERS)}
          >
            <RefreshCw size={13} /> Reset
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}
      {toast && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1 flex-wrap">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                subTab === t.id
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <ListCalendarToggle view={view} onChange={setView} />
          <Button
            variant="success"
            size="sm"
            onClick={() => exportPpmWorkbook({ tasks, inspections, assets })}
            disabled={loading}
          >
            <Download size={14} /> Export PPM Workbook (.xlsx)
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-sm text-slate-400 animate-pulse">
          Loading PPM data…
        </div>
      ) : view === 'calendar' ? (
        <CalendarView
          items={tasks}
          getItemDate={(t) => t.nextDueDate || t.inspectionDate}
          renderItem={(t) => (
            <div
              key={t.id}
              className={`rounded px-1 py-0.5 text-[9px] truncate border ${
                t.status === 'Completed'
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                  : t.status === 'Overdue' || t.status === 'Action Required'
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                  : 'bg-sky-500/20 border-sky-500/40 text-sky-200'
              }`}
              title={`${t.item} · ${t.frequency} · Tech: ${t.assignedTech || t.assignedTo || '—'}`}
            >
              {t.frequency?.slice(0, 3)} · {t.item} · {t.assignedTech || t.assignedTo || '—'}
            </div>
          )}
        />
      ) : (
        <>
          {subTab === 'roadmap' && (
            <PpmRoadmap
              tasks={tasks}
              inspections={inspections}
              filters={filters}
              onCreateTask={createTask}
              onDeleteTask={deleteTask}
              onLogInspection={(task) => setLogTask(task)}
              onCreateTicket={() => {}}
            />
          )}
          {subTab === 'assets' && (
            <PpmAssetRegister
              assets={assets}
              onCreate={createAsset}
              onDelete={deleteAsset}
              onImportSamples={importSamples}
            />
          )}
          {subTab === 'log' && (
            <PpmExecutionLog
              inspections={inspections}
              onCloseWo={closeWo}
              onUpdateInspection={updateInspection}
              onDeleteInspection={deleteInspection}
            />
          )}
        </>
      )}

      <LogInspectionModal
        open={Boolean(logTask)}
        task={logTask}
        repeatCount={logTask ? inspections.filter((i) => i.taskId === logTask.id).length + 1 : 1}
        onClose={() => setLogTask(null)}
        onSubmit={submitInspection}
        onCreateTicket={() => {}}
      />
    </div>
  );
}
