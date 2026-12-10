import { useMemo, useState } from 'react';
import { Plus, Lock, Search, Inbox, List, LayoutGrid } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Dashboard } from '@/components/issues/Dashboard';
import { Filters } from '@/components/issues/Filters';
import { TicketCard } from '@/components/issues/TicketCard';
import { RegisterIssueModal } from '@/components/issues/RegisterIssueModal';
import { ResolveModal } from '@/components/issues/ResolveModal';
import { Button, EmptyState, Input, Select } from '@/components/ui/Primitives';

export function IssuesBoard({ onLogin }) {
  const { issues, settings, isStaff, lists } = useApp();
  const [filters, setFilters] = useState({
    status: '',
    building: '',
    location: '',
    floor: '',
    scope: '',
    owner: '',
    resolvedByOwner: '',
    priority: '',
    taskCategory: '',
    reportedDate: '',
    essentialOnly: false,
  });
  const [search, setSearch] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState(null);
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'list' : 'gallery'
  );

  // Public visitors only see unresolved (Open / In Progress) issues.
  const baseIssues = isStaff
    ? issues
    : issues.filter((i) => i.status === 'Open' || i.status === 'In Progress');

  const filtered = useMemo(() => {
    return baseIssues
      .filter((i) => (filters.status ? i.status === filters.status : true))
      .filter((i) => (filters.building ? i.building === filters.building : true))
      .filter((i) => {
        if (!filters.location) return true;
        if (filters.location === 'Other') {
          return !lists.locations.includes(i.location);
        }
        return (i.location || '').toLowerCase().includes(filters.location.toLowerCase());
      })
      .filter((i) => (filters.floor ? i.floor === filters.floor : true))
      .filter((i) => (filters.scope ? i.scope === filters.scope : true))
      .filter((i) =>
        filters.owner ? i.assignedOwner === filters.owner : true
      )
      .filter((i) =>
        filters.resolvedByOwner ? i.resolvedByOwner === filters.resolvedByOwner : true
      )
      .filter((i) => (filters.taskCategory ? (i.taskCategory || 'CM') === filters.taskCategory : true))
      .filter((i) => (filters.priority ? i.priority === filters.priority : true))
      .filter((i) =>
        filters.reportedDate ? dateKey(i.createdAt) === filters.reportedDate : true
      )
      .filter((i) => (filters.essentialOnly ? i.essential : true))
      .filter((i) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          (i.id || '').toLowerCase().includes(q) ||
          (i.description || '').toLowerCase().includes(q) ||
          (i.building || '').toLowerCase().includes(q) ||
          (i.location || '').toLowerCase().includes(q) ||
          i.subLocation?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // essential first, then newest
        if (a.essential !== b.essential) return a.essential ? -1 : 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
  }, [baseIssues, filters, search, lists.locations]);

  // Public mode locked
  if (!isStaff && settings.privateMode) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="inline-flex p-4 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/30 mb-4">
          <Lock size={32} />
        </div>
        <h2 className="text-lg font-semibold text-slate-200">
          Welcome to Lusail International Circuit
        </h2>
        <p className="text-sm text-slate-400 mt-2 max-w-sm mx-auto">
          Staff can log in to view and manage issues.
        </p>
        {onLogin && (
          <div className="mt-6">
            <Button variant="primary" onClick={onLogin}>
              <Lock size={15} /> Staff Login
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Dashboard issues={issues} />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket ID, description, location…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          {isStaff && (
            <div className="hidden lg:flex items-center rounded-lg border border-slate-700 bg-slate-900/80 p-0.5">
              
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition ${viewMode === 'gallery' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <LayoutGrid size={13} /> Gallery View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition ${viewMode === 'list' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <List size={13} /> Row View
              </button>
            </div>
          )}
          {isStaff && (
            <Button onClick={() => setRegisterOpen(true)}>
              <Plus size={16} /> Register Issue
            </Button>
          )}
        </div>
      </div>

      <Select
        value={filters.taskCategory}
        onChange={(e) => setFilters((f) => ({ ...f, taskCategory: e.target.value }))}
        className="text-xs py-1.5 w-auto"
      >
        <option value="">All Categories</option>
        {['CM', 'General Requirement', 'Event Delivery'].map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </Select>

      <Filters
        issues={baseIssues}
        lists={lists}
        values={filters}
        onChange={setFilters}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No issues match your filters"
          subtitle={
            isStaff
              ? 'Register a new issue to get started.'
              : 'The operations team has no open issues matching these filters.'
          }
          action={
            isStaff && (
              <Button onClick={() => setRegisterOpen(true)}>
                <Plus size={16} /> Register Issue
              </Button>
            )
          }
        />
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {filtered.length} issue{filtered.length !== 1 ? 's' : ''}
            {!isStaff && ' · showing open issues only'}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filtered.map((issue) => (
              <TicketCard
                key={issue.id}
                issue={issue}
                viewMode={viewMode}
                onResolve={setResolveTarget}
              />
            ))}
          </div>
        </>
      )}

      <RegisterIssueModal open={registerOpen} onClose={() => setRegisterOpen(false)} />
      <ResolveModal
        issue={resolveTarget}
        onClose={() => setResolveTarget(null)}
      />
    </div>
  );
}

function dateKey(isoDate) {
  const date = new Date(isoDate);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
