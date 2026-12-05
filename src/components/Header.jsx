import { useState } from 'react';
import {
  LogOut,
  Settings as SettingsIcon,
  Lock,
  Eye,
  EyeOff,
  User,
  Bell,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { SettingsModal } from '@/components/SettingsModal';
import { Button } from '@/components/ui/Primitives';
import { formatDateTime } from '@/utils/format';

export function Header({ activeTab, onTabChange, onLogin }) {
  const { settings, isStaff, currentUser, isManager, logout, togglePrivateMode, moduleVisibility, notifications, markNotificationsRead } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const allTabs = [
    { id: 'mytasks', label: 'My Tasks', techOnly: true },
    { id: 'issues', label: 'Issues & Observations', module: 'issues' },
    { id: 'ppm', label: 'PPM & Inspections', module: 'ppm' },
    { id: 'events', label: 'Event Timelines', module: 'events' },
    { id: 'comms', label: 'Communication Log', module: 'comms' },
    { id: 'inventory', label: 'Inventory & Stock' },
    { id: 'lists', label: 'Backend Lists', managerOnly: true },
    { id: 'layout', label: 'Venue Layout', module: 'layout' },
  ];
  const tabs = allTabs
    .filter((t) => !t.techOnly || currentUser?.role === 'Technician')
    .filter((t) => !t.managerOnly || isManager)
    .filter((t) => !t.module || (moduleVisibility && moduleVisibility[t.module] !== false));

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-lg border-b border-slate-800">
      {/* top bar — brand left, actions pinned right (never pushed off-screen) */}
      <div className="px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="h-9 w-12 sm:w-14 rounded-lg bg-white px-1.5 py-1 shadow-lg shadow-black/20 shrink-0 flex items-center justify-center">
            <img
              src="/lic-logo.png"
              alt="Lusail International Circuit"
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
              {settings.venueName}
            </h1>
            {isStaff && currentUser ? (
              <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                <User size={11} className="shrink-0" />
                <span className="text-sky-300 font-medium">{currentUser.fullName}</span>
                {currentUser.role && (
                  <span className="text-violet-300 shrink-0">· {currentUser.role}</span>
                )}
                {currentUser.email && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="truncate">{currentUser.email}</span>
                  </>
                )}
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300 shrink-0">{currentUser.team}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 truncate">
                Operations &amp; Facility Management
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isStaff && (
            <>
              {/* notification bell — assignments, reassignments, low stock */}
              <div className="relative">
                <button
                  onClick={() => {
                    setBellOpen((o) => !o);
                    if (!bellOpen) markNotificationsRead();
                  }}
                  className="relative p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
                  aria-label="Notifications"
                >
                  <Bell size={17} />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden z-50">
                    <div className="px-3 py-2 border-b border-slate-800 text-xs font-semibold text-slate-200">
                      Notifications
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-3 py-4 text-xs text-slate-500 text-center">
                          No notifications yet. You'll be alerted when tasks are assigned
                          or stock runs low.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className="px-3 py-2 border-b border-slate-800/60 last:border-0">
                            <p className="text-xs font-medium text-sky-300">{n.title}</p>
                            {n.body && <p className="text-[11px] text-slate-400 mt-0.5">{n.body}</p>}
                            <p className="text-[10px] text-slate-600 mt-0.5">{formatDateTime(n.at)}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {isManager && (
                <>
                  <button
                    onClick={() => togglePrivateMode(!settings.privateMode)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 sm:px-2.5 text-xs font-medium border transition ${
                      settings.privateMode
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    }`}
                    title={
                      settings.privateMode
                        ? 'Private Mode — internal staff only'
                        : 'Public View — board visible to visitors'
                    }
                  >
                    {settings.privateMode ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span className="hidden sm:inline">
                      {settings.privateMode ? 'Private' : 'Public'}
                    </span>
                  </button>
                  <button
                    onClick={() => setSettingsOpen(true)}
                    className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
                    aria-label="Settings"
                  >
                    <SettingsIcon size={18} />
                  </button>
                </>
              )}
              <Button variant="secondary" size="sm" onClick={logout}>
                <LogOut size={15} /> <span className="hidden sm:inline">Logout</span>
              </Button>
            </>
          )}
          {!isStaff && (
            <Button variant="primary" size="sm" onClick={onLogin}>
              <Lock size={14} /> <span className="hidden sm:inline">Staff Login</span>
              <span className="sm:hidden">Login</span>
            </Button>
          )}
        </div>
      </div>

      {/* nav tabs — own row, horizontally scrollable on phones */}
      <nav
        className="px-2 sm:px-6 flex gap-1 overflow-x-auto border-t border-slate-800/60"
        aria-label="Sections"
      >
        {(isStaff ? tabs : tabs.filter((t) => t.id === 'issues')).map((t) => (
          <button
            key={t.id}
            onClick={() => isStaff && onTabChange(t.id)}
            className={`relative whitespace-nowrap px-3 py-2.5 text-xs sm:text-sm font-medium transition ${
              activeTab === t.id
                ? 'text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            } ${isStaff ? '' : 'cursor-default'}`}
          >
            {t.label}
            {isStaff && activeTab === t.id && (
              <span className="absolute left-2 right-2 -bottom-px h-0.5 bg-sky-400 rounded-full" />
            )}
          </button>
        ))}
      </nav>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
