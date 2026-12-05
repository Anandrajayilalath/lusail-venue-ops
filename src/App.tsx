import { useState, useEffect } from 'react';
import { LoginModal } from '@/components/LoginModal';
import { AppProvider, useApp } from '@/context/AppContext';
import { Header } from '@/components/Header';
import { IssuesBoard } from '@/components/issues/IssuesBoard';
import { MyAssignedTasks } from '@/components/issues/MyAssignedTasks';
import { BackendLists } from '@/components/BackendLists';
import { VenueLayout } from '@/components/VenueLayout';
import { PpmAndInspections } from '@/components/ppm/PpmAndInspections';
import { EventTimelines } from '@/components/events/EventTimelines';
import { CommunicationLog } from '@/components/CommunicationLog';
import { InventoryTab } from '@/components/InventoryTab';
import { StaffUserAccounts } from '@/components/StaffUserAccounts';
import { TabErrorBoundary } from '@/components/ui/TabErrorBoundary';

// Visible tab list shared by the shell and the header, so a hidden module can
// never be the active tab.
function visibleTabs(moduleVisibility: Record<string, boolean> | null) {
  const tabs = [
    { id: 'issues', module: 'issues' },
    { id: 'ppm', module: 'ppm' },
    { id: 'events', module: 'events' },
    { id: 'comms', module: 'comms' },
    { id: 'inventory', module: null },
    { id: 'lists', module: null },
    { id: 'layout', module: 'layout' },
  ];
  return tabs.filter((t) => !t.module || moduleVisibility?.[t.module] !== false);
}

function Shell() {
  const { isStaff, currentUser, moduleVisibility } = useApp();
  const [tab, setTab] = useState('issues');
  const [loginOpen, setLoginOpen] = useState(false);

  // Technicians land on their focused My Assigned Tasks home view.
  const isTechnician = isStaff && currentUser?.role === 'Technician';
  const tabs = visibleTabs(moduleVisibility);
  const defaultTab = isTechnician ? 'mytasks' : 'issues';
  const activeTab = isStaff ? (tab === 'mytasks' || tabs.some((t) => t.id === tab) ? tab : defaultTab) : 'issues';

  // If an Admin hides the module currently on screen, fall back to the first
  // visible tab immediately.
  useEffect(() => {
    if (isStaff && activeTab !== 'mytasks' && !tabs.some((t) => t.id === activeTab)) {
      setTab(defaultTab);
    }
  }, [isStaff, activeTab, tabs, defaultTab]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header activeTab={activeTab} onTabChange={setTab} onLogin={() => setLoginOpen(true)} />
      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <TabErrorBoundary key={activeTab}>
          {activeTab === 'issues' && <IssuesBoard />}
          {activeTab === 'mytasks' && <MyAssignedTasks />}
          {activeTab === 'ppm' && <PpmAndInspections />}
          {activeTab === 'events' && <EventTimelines />}
          {activeTab === 'comms' && <CommunicationLog />}
          {activeTab === 'inventory' && <InventoryTab />}
          {activeTab === 'lists' && <BackendLists />}
          {activeTab === 'layout' && <VenueLayout onGoToIssues={() => setTab('issues')} />}
        </TabErrorBoundary>
      </main>
      <footer className="px-4 sm:px-6 py-6 text-center text-[11px] text-slate-600 border-t border-slate-900">
        Lusail International Circuit · Venue Operations &amp; Facility Management
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
