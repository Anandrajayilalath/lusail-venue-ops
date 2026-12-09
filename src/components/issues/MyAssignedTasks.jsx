import { useMemo, useState } from 'react';
import { Wrench, Clock3, ShieldCheck, ClipboardList } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { TicketCard } from '@/components/issues/TicketCard';
import { RegisterIssueModal } from '@/components/issues/RegisterIssueModal';
import { Button, EmptyState } from '@/components/ui/Primitives';

// Technician-focused home: only tickets assigned to the signed-in technician,
// grouped by workflow stage.
export function MyAssignedTasks() {
  const { issues, currentUser } = useApp();
  const [subTab, setSubTab] = useState('assigned');
  const [registerOpen, setRegisterOpen] = useState(false);

  const mine = useMemo(
    () => issues.filter((i) => i.assignedTech === currentUser?.fullName),
    [issues, currentUser]
  );

  const groups = {
    assigned: mine.filter((i) => i.status === 'Open' || i.status === 'In Progress'),
    pending: mine.filter((i) => i.status === 'Pending Verification'),
    completed: mine.filter(
      (i) => i.status === 'Verified & Closed' || i.status === 'Resolved' || i.status === 'Closed'
    ),
  };

  const TABS = [
    { id: 'assigned', label: 'Assigned', icon: Wrench, items: groups.assigned },
    { id: 'pending', label: 'Pending Verification', icon: Clock3, items: groups.pending },
    { id: 'completed', label: 'Completed', icon: ShieldCheck, items: groups.completed },
  ];
  const active = TABS.find((t) => t.id === subTab);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-sky-200 flex items-center gap-2">
            <ClipboardList size={16} /> My Assigned Tasks
          </h2>
          <p className="text-xs text-sky-300/70 mt-0.5">
            {currentUser?.fullName} · {mine.length} ticket{mine.length !== 1 ? 's' : ''} assigned to you
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setRegisterOpen(true)}>
          + Register New Issue
        </Button>
      </div>

      <div className="flex gap-1 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition inline-flex items-center gap-1.5 ${
              subTab === t.id
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            <t.icon size={13} /> {t.label} ({t.items.length})
          </button>
        ))}
      </div>

      {active.items.length === 0 ? (
        <EmptyState
          icon={active.icon}
          title={`No ${active.label.toLowerCase()} tickets`}
          subtitle={
            subTab === 'assigned'
              ? 'New assignments from your Supervisor will appear here.'
              : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {active.items.map((issue) => (
            <TicketCard key={issue.id} issue={issue} onResolve={() => {}} />
          ))}
        </div>
      )}

      <RegisterIssueModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </div>
  );
}
