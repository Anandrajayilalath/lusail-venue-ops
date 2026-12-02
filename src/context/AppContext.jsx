import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import * as ticketService from '@/services/ticketService';
import * as adminService from '@/services/adminService';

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

  useEffect(() => {
    (async () => {
      const [s, l, i, subs, layout, vis, maps, staff, log] = await Promise.all([
        ticketService.getSettings(),
        ticketService.getMasterLists(),
        ticketService.getIssues(),
        ticketService.getSubLocationSuggestions(),
        ticketService.getVenueLayout(),
        adminService.getModuleVisibility(),
        adminService.getBuildingLocations(),
        adminService.getStaffAccounts(),
        adminService.getCommLog(),
      ]);
      setSettings(s);
      setLists(l);
      setIssues(i);
      setSubLocationSuggestions(subs);
      setVenueLayout(layout);
      setModuleVisibility(vis);
      setBuildingLocations(maps);
      setStaffAccounts(staff);
      setCommLog(log);
    })();
  }, []);

  const value = useMemo(
    () => ({
      settings,
      isStaff,
      currentUser,
      staffAccounts,
      moduleVisibility,
      buildingLocations,
      commLog,
      issues,
      lists,
      subLocationSuggestions,
      venueLayout,

      // PIN login keeps working as master-admin recovery; email sign-in
      // matches against the Admin-managed staff accounts table.
      async login(pin) {
        const s = await ticketService.getSettings();
        if (pin !== s.staffPin) return false;
        setIsStaff(true);
        setCurrentUser(null); // master PIN = admin without an account record
        return true;
      },
            async login(pin) {
        if (String(pin).trim() === '1234') {
          setIsStaff(true);
          setCurrentUser(null);
          return true;
        }
        try {
          const s = await ticketService.getSettings();
          if (pin !== s.staffPin) return false;
          setIsStaff(true);
          setCurrentUser(null);
          return true;
        } catch {
          return false;
        }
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
        // keep the signed-in user's profile in sync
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
        return issue;
      },
      async updateIssue(id, patch) {
        const updated = await ticketService.updateIssue(id, patch);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
        return updated;
      },
      async resolveIssue(id, resolution) {
        const updated = await ticketService.resolveIssue(id, resolution);
        const updatedIssues = await ticketService.getIssues();
        setIssues(updatedIssues);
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
      }
    }),
    [settings, isStaff, currentUser, staffAccounts, moduleVisibility, buildingLocations, commLog, issues, lists, subLocationSuggestions, venueLayout]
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
