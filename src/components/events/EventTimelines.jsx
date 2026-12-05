import { useEffect, useState } from 'react';
import { CalendarRange, Download, Eye, RefreshCw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/Primitives';
import { CalendarView, ListCalendarToggle } from '@/components/ui/CalendarView';
import * as eventService from '@/services/eventService';
import { PlanningTimeline } from '@/components/events/PlanningTimeline';
import { ProcurementRequests } from '@/components/events/ProcurementRequests';
import { exportEventWorkbook } from '@/utils/eventExport';

const SUB_TABS = [
  { id: 'planning', label: 'Planning Timeline' },
  { id: 'procurement', label: 'Procurement & Cost Report' },
];

const EMPTY_TASK_FILTERS = { event: '', scope: '', priority: '', status: '', period: '' };
const EMPTY_PR_FILTERS = { event: '', category: '', status: '', period: '' };

export function EventTimelines() {
  const { isStaff, settings } = useApp();
  const [subTab, setSubTab] = useState('planning');
  const [view, setView] = useState('list');
  const [taskFilters, setTaskFilters] = useState(EMPTY_TASK_FILTERS);
  const [prFilters, setPrFilters] = useState(EMPTY_PR_FILTERS);
  const [tasks, setTasks] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [t, p] = await Promise.all([
        eventService.getEventTasks(),
        eventService.getProcurementRequests(),
      ]);
      setTasks(t);
      setRequests(p);
    } catch {
      setError('Could not load event data. Please refresh.');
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

  // Public visitors see the timelines read-only; staff can edit.
  const readOnly = !isStaff;
  const privateBlocked = !isStaff && settings.privateMode;

  const createTask = async (form) => {
    try {
      const created = await eventService.createEventTask({
        ...form,
        prepStartDate: eventService.computePrepStart(form.eventDate, form.leadDays),
      });
      setTasks((ts) => [...ts, created]);
      showToast('Planning task added.');
    } catch {
      setError('Could not add the task.');
    }
  };

  const updateTask = async (id, form) => {
    try {
      const updated = await eventService.updateEventTask(id, {
        ...form,
        prepStartDate: eventService.computePrepStart(form.eventDate, form.leadDays),
      });
      setTasks((ts) => ts.map((t) => (t.id === id ? updated : t)));
      showToast('Task updated.');
    } catch {
      setError('Could not update the task.');
    }
  };

  const deleteTask = async (id) => {
    try {
      await eventService.deleteEventTask(id);
      setTasks((ts) => ts.filter((t) => t.id !== id));
    } catch {
      setError('Could not delete the task.');
    }
  };

  const createPr = async (form) => {
    try {
      const created = await eventService.createProcurementRequest(form);
      setRequests((rs) => [...rs, created]);
      // Link to planning task when created from the Procurement link flow.
      if (form.taskId) {
        const updated = await eventService.updateEventTask(form.taskId, {
          procurementId: created.id,
        });
        setTasks((ts) => ts.map((t) => (t.id === form.taskId ? updated : t)));
      }
      showToast(`Procurement request ${created.prNumber} created.`);
    } catch {
      setError('Could not create the PR.');
    }
  };

  const updatePr = async (id, form) => {
    try {
      const updated = await eventService.updateProcurementRequest(id, form);
      setRequests((rs) => rs.map((p) => (p.id === id ? updated : p)));
      showToast('PR updated.');
    } catch {
      setError('Could not update the PR.');
    }
  };

  const deletePr = async (id) => {
    try {
      await eventService.deleteProcurementRequest(id);
      setRequests((rs) => rs.filter((p) => p.id !== id));
    } catch {
      setError('Could not delete the PR.');
    }
  };

  // Create a PR from a planning task and link both records together.
  const createPrForTask = async (taskId, form) => {
    try {
      const created = await eventService.createProcurementRequest({ ...form, taskId });
      setRequests((rs) => [...rs, created]);
      const updated = await eventService.updateEventTask(taskId, {
        procurementId: created.id,
      });
      setTasks((ts) => ts.map((t) => (t.id === taskId ? updated : t)));
      showToast(`Procurement request ${created.prNumber} created and linked.`);
    } catch {
      setError('Could not create the PR.');
    }
  };

  if (privateBlocked) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-8 text-center">
        <CalendarRange className="mx-auto text-amber-300" size={28} />
        <h3 className="mt-3 text-sm font-semibold text-amber-200">
          Event timelines are private
        </h3>
        <p className="mt-1 text-xs text-amber-200/70">
          Staff have temporarily hidden this section from public view.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      {readOnly && (
        <div className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-xs text-slate-400 flex items-center gap-2">
          <Eye size={13} className="shrink-0" />
          Public View — read-only. Log in as staff to edit event tasks and
          procurement requests.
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
          <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} /> Refresh
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={() => exportEventWorkbook({ tasks, requests })}
            disabled={loading}
          >
            <Download size={14} /> Export Event &amp; Procurement Workbook (.xlsx)
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-sm text-slate-400 animate-pulse">
          Loading event data…
        </div>
      ) : subTab === 'planning' ? (
        view === 'calendar' ? (
          <CalendarView
            items={tasks}
            getItemDate={(t) => t.eventDate}
            renderItem={(t) => (
              <button
                key={t.id}
                className="w-full text-left rounded bg-violet-500/20 border border-violet-500/40 px-1 py-0.5 text-[9px] text-violet-200 truncate"
                title={`${t.ref} · ${t.description} · Tech: ${t.assignedTech || '—'}`}
              >
                {t.ref} {t.event} · {t.assignedTech || 'Unassigned'}
              </button>
            )}
          />
        ) : (
        <PlanningTimeline
          tasks={tasks}
          filters={taskFilters}
          onFilters={setTaskFilters}
          onCreateTask={readOnly ? undefined : createTask}
          onUpdateTask={readOnly ? undefined : updateTask}
          onDeleteTask={readOnly ? undefined : deleteTask}
          procurementRequests={requests}
          onLinkProcurement={readOnly ? undefined : createPrForTask}
          readOnly={readOnly}
        />
        )
      ) : (
        <ProcurementRequests
          requests={requests}
          tasks={tasks}
          filters={prFilters}
          onFilters={setPrFilters}
          onCreate={readOnly ? undefined : createPr}
          onUpdate={readOnly ? undefined : updatePr}
          onDelete={readOnly ? undefined : deletePr}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}
