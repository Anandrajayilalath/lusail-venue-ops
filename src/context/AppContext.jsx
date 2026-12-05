import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as ticketService from '@/services/ticketService';
import * as adminService from '@/services/adminService';
import { DEFAULT_STAFF_ROSTER } from '@/services/adminService';
import { notifyIssueAssigned, notifyEventTaskAssigned, notifyPpmDue } from '@/utils/notifications';

/** @type {import('react').Context<any>} */
const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [isStaff, setIsStaff] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [moduleVisibility, setModuleVisibility] = useState(null);
  const [buildingLocations, setBuildingLocations] = useState({});
  const [commLog, setCommLog] = useState([]);
  const [lists, setLists] = useState(null);
  const [issues, setIssues] = useState([]);
  const [subLocationSuggestions, setSubLocationSuggestions] = useState([]);
  const [venueLayout, setVenueLayout] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    (async () => {
      const [s, l, i, subs, layout, vis, maps, staff, log, inv] = await Promise.all([
        ticketService.getSettings(),
        ticketService.getMasterLists(),
        ticketService.getIssues(),
        ticketService.getSubLocationSuggestions(),
        ticketService.getVenueLayout(),
        adminService.getModuleVisibility(),
        adminService.getBuildingLocations(),
        adminService.getStaffAccounts(),
        adminService.getCommLog(),
        ticketService.getInventoryItems(),
      ]);
      setSettings(s);
      setLists(l);
      setIssues(i);
      setSubLocationSuggestions(subs);
      setVenueLayout(layout);
      setModuleVisibility(vis);
      setBuildingLocations(maps);
      setCommLog(log);
      setInventory(inv);

      // One-time roster load: seed the default Head/Supervisor/Technician
      // accounts (PIN 1234) when the staff table is empty.
      if (staff.length === 0) {
        try {
          await Promise.all(
            DEFAULT_STAFF_ROSTER.map((m) =>
              adminService.createStaffAccount({ ...m, passwordPin: '1234', active: true })
            )
          );
          setStaffAccounts(await adminService.getStaffAccounts());
        } catch {
          setStaffAccounts([]);
        }
      } else {
        setStaffAccounts(staff);
      }
    })();
  }, []);

    const showSystemAlert = async (title, body) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/lic-logo.png',
          badge: '/lic-logo.png',
          vibrate: [200, 100, 200],
          tag: `${title}-${Date.now()}`,
        });
        return;
      }
    } catch { /* fallback below */ }
    try { new Notification(title, { body }); } catch { /* ignore */ }
  };

   const showSystemAlert = async (title, body) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/lic-logo.png',
          badge: '/lic-logo.png',
          vibrate: [200, 100, 200],
          tag: `${title}-${Date.now()}`,
        });
        return;
      }
    } catch { /* fallback below */ }
    try { new Notification(title, { body }); } catch { /* ignore */ }
  };

  const pushNotification = (title, body) => {
    const n = { id: `${Date.now()}-${Math.random()}`, title, body, at: new Date().toISOString(), read: false };
    setNotifications((list) => [n, ...list].slice(0, 30));
    showSystemAlert(title, body);
  };

  // Poll every 15s while logged in so technicians receive real-time push alerts on their phone
  useEffect(() => {
    if (!currentUser) return;
    const myName = (currentUser.fullName || '').trim().toLowerCase();
    const myEmail = (currentUser.email || '').trim().toLowerCase();
    const seenKey = `lic_seen_tickets_${myEmail || myName}`;

    const checkAssignments = async () => {
      try {
        const latest = await ticketService.getIssues();
        setIssues(latest);
        const mine = latest.filter((t) => {
          if (t.status === 'Closed' || t.status === 'Verified & Closed') return false;
          const tech = (t.concernedPerson || t.assignedTo || '').trim().toLowerCase();
          const email = (t.concernedEmail || '').trim().toLowerCase();
          return (myName && tech === myName) || (myEmail && email === myEmail);
        });
        const prevIds = JSON.parse(localStorage.getItem(seenKey) || 'null');
        const currentIds = mine.map((t) => t.id);
        if (prevIds !== null) {
          mine.forEach((t) => {
            if (!prevIds.includes(t.id)) {
              pushNotification(
                `New Task Assigned: ${t.ticketCode || t.id}`,
                `${t.building || ''} ${t.location || ''} — ${t.itemName || t.description || ''}`
              );
            }
          });
        }
        localStorage.setItem(seenKey, JSON.stringify(currentIds));
      } catch { /* ignore network hiccup */ }
    };

    checkAssignments();
    const timer = setInterval(checkAssignments, 15000);
    return () => clearInterval(timer);
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    const myName = (currentUser.fullName || '').trim().toLowerCase();
    const myEmail = (currentUser.email || '').trim().toLowerCase();
    const seenKey = `lic_seen_tickets_${myEmail || myName}`;

    const checkAssignments = async () => {
      try {
        const latest = await ticketService.getIssues();
        setIssues(latest);
        const mine = latest.filter((t) => {
          if (t.status === 'Closed' || t.status === 'Verified & Closed') return false;
          const tech = (t.concernedPerson || t.assignedTo || '').trim().toLowerCase();
          const email = (t.concernedEmail || '').trim().toLowerCase();
          return (myName && tech === myName) || (myEmail && email === myEmail);
        });
        const prevIds = JSON.parse(localStorage.getItem(seenKey) || 'null');
        const currentIds = mine.map((t) => t.id);
        if (prevIds !== null) {
          mine.forEach((t) => {
            if (!prevIds.includes(t.id)) {
              pushNotification(
                `New Task Assigned: ${t.ticketCode || t.id}`,
                `${t.building || ''} ${t.location || ''} — ${t.itemName || t.description || ''}`
              );
            }
          });
        }
        localStorage.setItem(seenKey, JSON.stringify(currentIds));
      } catch { /* ignore network hiccup */ }
    };

    checkAssignments();
    const timer = setInterval(checkAssignments, 15000);
    return () => clearInterval(timer);
  }, [currentUser]);


  const isManager = (user) => !!user && ['Head', 'Supervisor'].includes(user.role);

  const value = useMemo(
    () => ({
      settings,
      isStaff,
      currentUser,
      isManager: isManager(currentUser),
      staffAccounts,
      moduleVisibility,
      buildingLocations,
      commLog,
      issues,
      lists,
      subLocationSuggestions,
      venueLayout,
      inventory,
      notifications,

      pushNotification,
      markNotificationsRead: () =>
        setNotifications((list) => list.map((n) => ({ ...n, read: true }))),

      // Master PIN (1234) signs in as Head (Admin) without an account record;
      // email sign-in matches the staff accounts table case-insensitively.
      async login(pin) {
        if (String(pin).trim() === '1234') {
          setIsStaff(true);
          setCurrentUser({ fullName: 'Administrator', email: '', team: 'Operations', role: 'Head' });
          return true;
        }
        try {
          const s = await ticketService.getSettings();
          if (pin !== s.staffPin) return false;
          setIsStaff(true);
          setCurrentUser({ fullName: 'Administrator', email: '', team: 'Operations', role: 'Head' });
          return true;
        } catch {
          return false;
        }
      },
      async loginWithEmail(email, password) {
        const norm = String(email).trim().toLowerCase();
        const account = staffAccounts.find(
          (a) => a.active && a.email.toLowerCase() === norm
        );
        if (!account || account.passwordPin !== password.trim()) return false;
        setIsStaff(true);
        setCurrentUser(account);
        return true;
      },
      logout() {
        setIsStaff(false);
        setCurrentUser(null);
      },
      async updateSettings(patch) {
        const next = await ticketService.saveSettings(patch);
        setSettings(next);
        return next;
      },
      async togglePrivateMode(next) {
        const updated = await ticketService.saveSettings({ privateMode: next });
        setSettings(updated);
        return updated;
      },

      async refreshStaffAccounts() {
        const accounts = await adminService.getStaffAccounts();
        setStaffAccounts(accounts);
        return accounts;
      },
      async createStaffAccount(payload) {
        await adminService.createStaffAccount(payload);
        return this.refreshStaffAccounts();
      },
      async updateStaffAccount(id, patch) {
        const updated = await adminService.updateStaffAccount(id, patch);
        setStaffAccounts((list) => list.map((a) => (a.id === id ? updated : a)));
        setCurrentUser((u) => (u && u.id === id ? updated : u));
        return updated;
      },
      async deleteStaffAccount(id) {
        await adminService.deleteStaffAccount(id);
        setStaffAccounts((list) => list.filter((a) => a.id !== id));
      },

      async updateModuleVisibility(patch) {
        const next = { ...moduleVisibility, ...patch };
        await adminService.saveModuleVisibility(next);
        setModuleVisibility(next);
        return next;
      },
      async updateBuildingLocations(patch) {
        const next = { ...buildingLocations, ...patch };
        await adminService.saveBuildingLocations(next);
        setBuildingLocations(next);
        return next;
      },

      async refreshCommLog() {
        const log = await adminService.getCommLog();
        setCommLog(log);
        return log;
      },
      async createCommEntry(payload) {
        await adminService.createCommLog(payload);
        return this.refreshCommLog();
      },
      async updateCommEntry(id, patch) {
        const updated = await adminService.updateCommLog(id, patch);
        setCommLog((log) => log.map((c) => (c.id === id ? updated : c)));
        return updated;
      },
      async deleteCommEntry(id) {
        await adminService.deleteCommLog(id);
        setCommLog((log) => log.filter((c) => c.id !== id));
      },

      async refreshLists() {
        const l = await ticketService.getMasterLists();
        setLists(l);
        return l;
      },
      async addMasterItem(key, val) {
        await ticketService.addMasterItem(key, val);
        const updated = await ticketService.getMasterLists();
        setLists(updated);
        return updated;
      },
      async updateMasterItem(key, oldVal, newVal) {
        await ticketService.updateMasterItem(key, oldVal, newVal);
        const updated = await ticketService.getMasterLists();
        setLists(updated);
        return updated;
      },
      async deleteMasterItem(key, val) {
        await ticketService.deleteMasterItem(key, val);
        const updated = await ticketService.getMasterLists();
        setLists(updated);
        return updated;
      },
      async resetMasterLists() {
        const l = await ticketService.resetMasterLists();
        setLists(l);
        return l;
      },
      async refreshVenueLayout() {
        const layout = await ticketService.getVenueLayout();
        setVenueLayout(layout);
        return layout;
      },
      async uploadVenueLayoutImage(file) {
        const layout = await ticketService.uploadVenueLayoutImage(file);
        setVenueLayout(layout);
        return layout;
      },
      async saveVenueLayout(config) {
        const layout = await ticketService.saveVenueLayout(config);
        setVenueLayout(layout);
        return layout;
      },

      async refreshIssues() {
        const i = await ticketService.getIssues();
        setIssues(i);
        return i;
      },
      async createIssue(payload) {
        const issue = await ticketService.createIssue(payload);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        const subs = await ticketService.getSubLocationSuggestions();
        setSubLocationSuggestions(subs);
        if (issue) {
          await ticketService.addWorkHistory({
            ticketId: issue.id,
            action: 'Registered & Assigned',
            actor: currentUser?.fullName || 'System',
            actorRole: currentUser?.role || 'Head',
            assignedTo: issue.assignedTech || issue.assignedOwner,
          });
          notifyIssueAssigned({ issue, autoEmails: settings?.autoEmails, actorName: currentUser?.fullName || 'System' });
          pushNotification(
            `Ticket ${issue.id} assigned`,
            `${issue.assignedTech || issue.assignedOwner} — ${issue.building} ${issue.location}`
          );
        }
        return issue;
      },
      async updateIssue(id, patch) {
        const updated = await ticketService.updateIssue(id, patch);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      // Assign / reassign a technician: updates the ticket and appends to the
      // work history log.
      async assignTechnician(id, techName, notes = '') {
        const previous = issues.find((i) => i.id === id);
        const isReassign = !!previous?.assignedTech && previous.assignedTech !== techName;
        const updated = await ticketService.updateIssue(id, { assignedTech: techName });
        await ticketService.addWorkHistory({
          ticketId: id,
          action: isReassign ? 'Reassigned' : 'Assigned',
          actor: currentUser?.fullName || 'System',
          actorRole: currentUser?.role || 'Head',
          assignedTo: techName,
          notes,
        });
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        if (updated) {
          notifyIssueAssigned({ issue: updated, autoEmails: settings?.autoEmails, actorName: currentUser?.fullName || 'System' });
          pushNotification(
            `Ticket ${id} ${isReassign ? 'reassigned' : 'assigned'}`,
            `${techName} — ${updated.building} ${updated.location}`
          );
        }
        return updated;
      },
      // Technician submits finished work — moves to Pending Verification.
      async submitWorkDone(id, { notes = '', resolvedPhoto = null } = {}) {
        const updated = await ticketService.updateIssue(id, {
          status: 'Pending Verification',
          resolutionNotes: notes,
        });
        if (resolvedPhoto) {
          await ticketService.updateIssue(id, {});
          // photo upload is handled by resolveIssue-style flow below
        }
        await ticketService.addWorkHistory({
          ticketId: id,
          action: 'Submitted Work Done',
          actor: currentUser?.fullName || 'Technician',
          actorRole: currentUser?.role || 'Technician',
          notes,
        });
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        pushNotification(`Ticket ${id} submitted for verification`, notes || 'Awaiting supervisor verification');
        return updated;
      },
      // Supervisor / Head verifies and closes, optionally reassigning follow-up
      // work to another technician.
      async verifyAndClose(id, { notes = '', followUpTech = '' } = {}) {
        const updated = await ticketService.updateIssue(id, {
          status: 'Verified & Closed',
          resolvedAt: new Date().toISOString(),
          resolvedByOwner: currentUser?.team || null,
          resolvedByStaff: currentUser?.fullName || null,
          resolutionNotes: notes,
        });
        await ticketService.addWorkHistory({
          ticketId: id,
          action: followUpTech ? 'Reassigned / Follow-up' : 'Verified & Closed',
          actor: currentUser?.fullName || 'Supervisor',
          actorRole: currentUser?.role || 'Head',
          assignedTo: followUpTech || null,
          notes,
        });
        if (followUpTech) {
          await ticketService.updateIssue(id, {
            status: 'Open',
            assignedTech: followUpTech,
            resolvedAt: null,
          });
          pushNotification(`Ticket ${id} follow-up assigned`, `${followUpTech} — continue work on this ticket`);
        }
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        pushNotification(
          `Ticket ${id} ${followUpTech ? 'reopened with follow-up' : 'verified & closed'}`,
          followUpTech || notes || ''
        );
        return updated;
      },
      async reopenIssue(id) {
        const updated = await ticketService.reopenIssue(id);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      async deleteIssue(id) {
        await ticketService.deleteIssue(id);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updatedIssues;
      },

      async getWorkHistory(ticketId) {
        return ticketService.getWorkHistory(ticketId);
      },
      async addWorkHistory(entry) {
        return ticketService.addWorkHistory({ ...entry, actor: entry.actor || currentUser?.fullName || 'System', actorRole: entry.actorRole || currentUser?.role || '' });
      },

      async refreshInventory() {
        const inv = await ticketService.getInventoryItems();
        setInventory(inv);
        return inv;
      },
      async createInventoryItem(payload) {
        const item = await ticketService.createInventoryItem(payload);
        return this.refreshInventory().then(() => item);
      },
      async updateInventoryItem(id, patch) {
        const updated = await ticketService.updateInventoryItem(id, patch);
        return this.refreshInventory().then(() => updated);
      },
      // Log consumption: reduces stock, flags low stock, and notifies.
      async logConsumption(id, qty, notes = '') {
        const item = inventory.find((i) => i.id === id);
        if (!item) return null;
        const nextQty = Math.max(0, item.currentQty - (Number(qty) || 0));
        const updated = await ticketService.updateInventoryItem(id, { currentQty: nextQty });
        const wasLow = item.currentQty <= item.minLimit;
        if (!wasLow && updated && updated.currentQty <= updated.minLimit) {
          const { notifyLowStock } = await import('@/utils/notifications');
          notifyLowStock({ item: updated, autoEmails: settings?.autoEmails });
          pushNotification(
            'Low Stock — Purchase Required',
            `${updated.itemCode} ${updated.itemName} at ${updated.currentQty} ${updated.unit || ''} (min ${updated.minLimit})`
          );
        }
        return this.refreshInventory().then(() => updated);
      },
      async deleteInventoryItem(id) {
        await ticketService.deleteInventoryItem(id);
        return this.refreshInventory();
      },
    }),
    [settings, isStaff, currentUser, staffAccounts, moduleVisibility, buildingLocations, commLog, issues, lists, subLocationSuggestions, venueLayout, inventory]
  );

  if (!settings || !lists || !moduleVisibility) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        <div className="animate-pulse">Loading Lusail Operations…</div>
      </div>
    );
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
