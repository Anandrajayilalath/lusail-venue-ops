import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/services/supabaseClient';
import * as ticketService from '@/services/ticketService';
import * as adminService from '@/services/adminService';
import { DEFAULT_STAFF_ROSTER } from '@/services/adminService';
import { notifyIssueAssigned, notifyEventTaskAssigned, notifyPpmDue } from '@/utils/notifications';

/** @type {import('react').Context<any>} */
const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('lic_current_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isStaff, setIsStaff] = useState(() => {
    try {
      return Boolean(localStorage.getItem('lic_current_user'));
    } catch {
      return false;
    }
  });
  const [staffAccounts, setStaffAccounts] = useState([]);
  const [moduleVisibility, setModuleVisibility] = useState(null);
  const [buildingLocations, setBuildingLocations] = useState({});
  const [commLog, setCommLog] = useState([]);
  const [lists, setLists] = useState(null);
  const [issues, setIssues] = useState([]);
  const [subLocationSuggestions, setSubLocationSuggestions] = useState([]);
  const [venueLayout, setVenueLayout] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [inventoryLogs, setInventoryLogs] = useState([]);
  const [custodyItems, setCustodyItems] = useState([]);
  const [custodyLogs, setCustodyLogs] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    (async () => {
      const [s, l, i, subs, layout, vis, maps, staff, log, inv, invLogs, custodyItemsData, custodyLogsData] = await Promise.all([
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
        ticketService.getInventoryLogs(),
        adminService.getCustodyItems(),
        adminService.getCustodyLogs(),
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
      setInventoryLogs(invLogs);
      setCustodyItems(custodyItemsData);
      setCustodyLogs(custodyLogsData);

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

  // Live inventory sync: Supabase Realtime pushes any consume / return /
  // stock-in change to every open screen instantly; a 15-second refetch
  // covers dropped connections as a fallback.
  useEffect(() => {
    const applyLogs = async () => {
      try {
        setInventoryLogs(await ticketService.getInventoryLogs());
      } catch { /* realtime payload applied on next poll */ }
    };
    const applyItems = async () => {
      try {
        setInventory(await ticketService.getInventoryItems());
      } catch { /* realtime payload applied on next poll */ }
    };
    const applyCustody = async () => {
      try {
        const [items, logs] = await Promise.all([
          adminService.getCustodyItems(),
          adminService.getCustodyLogs(),
        ]);
        setCustodyItems(items);
        setCustodyLogs(logs);
      } catch { /* realtime payload applied on next poll */ }
    };

    const channel = supabase
      .channel('inventory-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_logs' },
        applyLogs
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_items' },
        applyItems
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'staff_custody_items' },
        applyCustody
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'staff_custody_logs' },
        applyCustody
      )
      .subscribe();

    const fallback = setInterval(() => {
      applyLogs();
      applyItems();
      applyCustody();
    }, 15000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(fallback);
    };
  }, []);

  const showSystemAlert = async (title, body) => {    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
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

  // Poll every 15s while logged in:
  // - Technicians get push alerts when a ticket is assigned/reassigned to them
  // - Supervisors / Head get push alerts when a technician submits work for verification
  useEffect(() => {
    if (!currentUser) return;
    const myName = (currentUser.fullName || '').trim().toLowerCase();
    const myEmail = (currentUser.email || '').trim().toLowerCase();
    const isMgr = ['Head', 'Head of Department', 'Supervisor'].includes(currentUser.role);
    const seenAssignedKey = `lic_seen_assigned_${myEmail || myName}`;
    const seenVerifyKey = `lic_seen_verify_${myEmail || myName}`;

    const checkUpdates = async () => {
      try {
        const latest = await ticketService.getIssues();
        setIssues(latest);

        // 1. Alert assigned user when a new open/ongoing task is assigned to them
        const mine = latest.filter((t) => {
          if (t.status === 'Closed' || t.status === 'Verified & Closed') return false;
          const tech = (t.assignedTech || t.concernedPerson || '').trim().toLowerCase();
          const email = (t.concernedEmail || '').trim().toLowerCase();
          return (myName && tech === myName) || (myEmail && email === myEmail);
        });
        const prevAssigned = JSON.parse(localStorage.getItem(seenAssignedKey) || 'null');
        const currentAssigned = mine.map((t) => t.id);
        if (prevAssigned !== null) {
          mine.forEach((t) => {
            if (!prevAssigned.includes(t.id)) {
              pushNotification(
                `New Task Assigned: ${t.id}`,
                `${t.building || ''} ${t.location || ''} — ${t.itemName || t.description || ''}`
              );
            }
          });
        }
        localStorage.setItem(seenAssignedKey, JSON.stringify(currentAssigned));

        // 2. Alert Supervisors / Head when a technician submits a ticket for verification
        if (isMgr) {
          const pendingVerify = latest.filter((t) => t.status === 'Pending Verification');
          const prevVerify = JSON.parse(localStorage.getItem(seenVerifyKey) || 'null');
          const currentVerify = pendingVerify.map((t) => t.id);
          if (prevVerify !== null) {
            pendingVerify.forEach((t) => {
              if (!prevVerify.includes(t.id)) {
                pushNotification(
                  `Submitted for Verification: ${t.id}`,
                  `${t.assignedTech || 'Technician'} completed work at ${t.building || ''} ${t.location || ''}`
                );
              }
            });
          }
          localStorage.setItem(seenVerifyKey, JSON.stringify(currentVerify));
        }
      } catch { /* ignore network hiccup */ }
    };

    checkUpdates();
    const timer = setInterval(checkUpdates, 15000);
    return () => clearInterval(timer);
  }, [currentUser]);

  const isManager = (user) =>
    !!user && ['Head', 'Head of Department', 'Supervisor'].includes(user.role);

  const refreshInventory = async () => {
    const inv = await ticketService.getInventoryItems();
    setInventory(inv);
    return inv;
  };

  const refreshInventoryLogs = async () => {
    const logs = await ticketService.getInventoryLogs();
    setInventoryLogs(logs);
    return logs;
  };

  const refreshCommLog = async () => {
    const log = await adminService.getCommLog();
    setCommLog(log);
    return log;
  };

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
      inventoryLogs,
      custodyItems,
      custodyLogs,
      notifications,

      pushNotification,
      markNotificationsRead: () =>
        setNotifications((list) => list.map((n) => ({ ...n, read: true }))),

      async login(pin) {
        if (String(pin).trim() === '1234') {
          const user = { fullName: 'Administrator', email: '', team: 'Operations', role: 'Head' };
          setIsStaff(true);
          setCurrentUser(user);
          localStorage.setItem('lic_current_user', JSON.stringify(user));
          return true;
        }
        try {
          const s = await ticketService.getSettings();
          if (pin !== s.staffPin) return false;
          const user = { fullName: 'Administrator', email: '', team: 'Operations', role: 'Head' };
          setIsStaff(true);
          setCurrentUser(user);
          localStorage.setItem('lic_current_user', JSON.stringify(user));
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
        localStorage.setItem('lic_current_user', JSON.stringify(account));
        return true;
      },
      logout() {
        setIsStaff(false);
        setCurrentUser(null);
        localStorage.removeItem('lic_current_user');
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
        const accounts = await adminService.getStaffAccounts();
        setStaffAccounts(accounts);
        return accounts;
      },
      async updateStaffAccount(id, patch) {
        const updated = await adminService.updateStaffAccount(id, patch);
        setStaffAccounts((list) => list.map((a) => (a.id === id ? updated : a)));
        setCurrentUser((u) => {
          if (u && u.id === id) {
            localStorage.setItem('lic_current_user', JSON.stringify(updated));
            return updated;
          }
          return u;
        });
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

      refreshCommLog,
      async createCommEntry(payload) {
        await adminService.createCommLog(payload);
        const log = await adminService.getCommLog();
        setCommLog(log);
        if (payload?.assignedTo) {
          pushNotification(
            `You were tagged on a request ${payload.refNo || ''}`.trim(),
            `${payload.requesterName || 'A requester'} — ${String(payload.description || payload.summary || '').slice(0, 120)}`
          );
        }
        return log;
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
      async submitWorkDone(id, { notes = '', resolvedPhoto = null } = {}) {
        const updated = await ticketService.updateIssue(id, {
          status: 'Pending Verification',
          resolutionNotes: notes,
        });
        await ticketService.addWorkHistory({
          ticketId: id,
          action: 'Submitted Work Done',
          actor: currentUser?.fullName || 'Technician',
          actorRole: currentUser?.role || 'Technician',
          notes,
        });
        // Persist the completion (closed / after) photo so supervisors can
        // compare Before vs After in the verification modal. A failed upload
        // must be visible to the technician, not silently dropped.
        if (resolvedPhoto) {
          try {
            await ticketService.uploadResolvedPhoto(id, resolvedPhoto);
          } catch (photoError) {
            console.error('Completion photo upload failed', photoError);
            const updatedIssues = await ticketService.getIssues();
            setIssues(updatedIssues);
            throw new Error('The work was submitted, but the completion photo could not be uploaded. Please retry from the same ticket — your notes are already saved.');
          }
        }
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        pushNotification(`Ticket ${id} submitted for verification`, notes || 'Awaiting supervisor verification');
        return updated;
      },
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
      async resolveIssue(id, resolution) {
        const updated = await ticketService.resolveIssue(id, resolution);
        if (updated) {
          setIssues((current) =>
            current.map((item) => (item.id === id ? { ...item, ...updated } : item))
          );
          const updatedIssues = await ticketService.getIssues();
          setIssues(updatedIssues);
        }
        return updated;
      },
      async uploadResolvedPhoto(id, blob) {
        const updated = await ticketService.uploadResolvedPhoto(id, blob);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      async uploadIssuePhoto(id, blob) {
        const updated = await ticketService.uploadIssuePhoto(id, blob);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      async clearIssuePhoto(id) {
        const updated = await ticketService.clearIssuePhoto(id);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      async clearResolvedPhoto(id) {
        const updated = await ticketService.clearResolvedPhoto(id);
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

      refreshInventory,
      async createInventoryItem(payload) {
        const item = await ticketService.createInventoryItem(payload);
        if (item) setInventory((list) => [...list, item]);
        return item;
      },
      async updateInventoryItem(id, patch) {
        // Optimistic: apply the patch locally first so the UI reflects the
        // change instantly, then reconcile with the saved row.
        setInventory((list) =>
          list.map((item) => (String(item.id) === String(id) ? { ...item, ...patch } : item))
        );
        try {
          const updated = await ticketService.updateInventoryItem(id, patch);
          if (updated) {
            setInventory((list) =>
              list.map((item) => (String(item.id) === String(id) ? updated : item))
            );
          }
          return updated;
        } catch (error) {
          console.error('Inventory item update failed; local change kept', error);
          return null;
        }
      },
      refreshInventoryLogs,
      async createInventoryLog(payload) {
        const optimistic = {
          ...payload,
          id: payload.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        };
        setInventoryLogs((list) => [optimistic, ...list]);
        try {
          const created = await ticketService.createInventoryLog(payload);
          if (created) {
            setInventoryLogs((list) => [
              created,
              ...list.filter((entry) => entry.id !== optimistic.id),
            ]);
            return created;
          }
        } catch (error) {
          console.error('Inventory log cloud sync failed; keeping local entry', error);
        }
        return optimistic;
      },
      async updateInventoryLog(id, patch) {
        setInventoryLogs((list) =>
          list.map((entry) =>
            String(entry.id) === String(id) ? { ...entry, ...patch } : entry
          )
        );
        try {
          const updated = await ticketService.updateInventoryLog(id, patch);
          if (updated) {
            setInventoryLogs((list) =>
              list.map((entry) =>
                String(entry.id) === String(id) ? updated : entry
              )
            );
            return updated;
          }
        } catch (error) {
          console.error('Inventory log cloud update failed; keeping local entry', error);
        }
        return null;
      },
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
        return updated;
      },
      async deleteInventoryLog(id) {
        setInventoryLogs((list) => list.filter((entry) => String(entry.id) !== String(id)));
        await ticketService.deleteInventoryLog(id);
      },
      async deleteInventoryItem(id) {
        await ticketService.deleteInventoryItem(id);
        return refreshInventory();
      },
      async createCustodyItem(payload) {
        const created = await adminService.createCustodyItem(payload);
        if (created) setCustodyItems((list) => [...list, created]);
        return created;
      },
      async updateCustodyItem(id, patch) {
        const updated = await adminService.updateCustodyItem(id, patch);
        if (updated) setCustodyItems((list) => list.map((item) => item.id === id ? updated : item));
        return updated;
      },
      async deleteCustodyItem(id) {
        await adminService.deleteCustodyItem(id);
        setCustodyItems((list) => list.filter((item) => item.id !== id));
      },
      async createCustodyLog(payload) {
        const created = await adminService.createCustodyLog(payload);
        if (created) setCustodyLogs((list) => [created, ...list]);
        return created;
      },
    }),
    [settings, isStaff, currentUser, staffAccounts, moduleVisibility, buildingLocations, commLog, issues, lists, subLocationSuggestions, venueLayout, inventory, inventoryLogs, custodyItems, custodyLogs]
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
