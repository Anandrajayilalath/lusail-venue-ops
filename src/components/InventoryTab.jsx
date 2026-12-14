import { useMemo, useRef, useState } from 'react';
import {
  Package,
  Plus,
  Trash2,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  RotateCcw,
  Pencil,
  Upload,
  Download,
} from 'lucide-react';
import { Modal, Field, Input, Select, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';

const STORE_CATEGORIES = [
  'All',
  'Civil',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Mechanical',
  'IT / ELV',
  'General',
];

const emptyItemForm = {
  reportDate: new Date().toISOString().slice(0, 10),
  itemCode: '',
  itemName: '',
  site: 'MAIN',
  scope: 'Civil',
  uom: 'Pcs',
  openingQty: 0,
  receivedQty: 0,
  consumedQty: 0,
  currentQty: 0,
  closingAmountQar: 0,
  minLimit: 10,
};

// Bulk edit across selected inventory items — only checked fields are applied.
function BulkEditModal({ count, onClose, onApply }) {
  const [useDate, setUseDate] = useState(false);
  const [useQty, setUseQty] = useState(false);
  const [useValue, setUseValue] = useState(false);
  const [useSite, setUseSite] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [qtyMode, setQtyMode] = useState('set');
  const [qty, setQty] = useState('');
  const [value, setValue] = useState('');
  const [site, setSite] = useState('MAIN');
  const anyField = useDate || useQty || useValue || useSite;

  const apply = () => {
    if (!anyField) return;
    onApply((item) => {
      const patch = {};
      if (useDate) patch.reportDate = date;
      if (useQty) {
        const n = Number(qty) || 0;
        patch.currentQty = qtyMode === 'set' ? Math.max(0, n) : Math.max(0, (Number(item.currentQty) || 0) + n);
      }
      if (useValue) patch.closingAmountQar = Number(value) || 0;
      if (useSite) patch.site = site;
      return patch;
    });
  };

  const checkRow = (checked, label, children) => (
    <div className="rounded-lg border border-slate-700 bg-slate-800/40 p-3">
      <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
        <input type="checkbox" checked={checked} onChange={(e) => children[0](e.target.checked)} className="h-4 w-4 accent-sky-500" />
        {label}
      </label>
      {checked && <div className="mt-2 pl-6">{children[1]}</div>}
    </div>
  );

  return (
    <Modal open onClose={onClose} disableBackdropClose title={`Bulk Edit ${count} Item${count !== 1 ? 's' : ''}`} subtitle="Only the fields you check below will be changed — everything else stays untouched" maxWidth="max-w-md">
      <div className="space-y-3">
        {checkRow(useDate, 'Date (Stock / Inspection / Updated Date)', [setUseDate, <Input key="d" type="date" value={date} onChange={(e) => setDate(e.target.value)} />])}
        {checkRow(useQty, 'Quantity', [setUseQty, <div key="q" className="flex gap-2">
          <Select value={qtyMode} onChange={(e) => setQtyMode(e.target.value)} className="w-36">
            <option value="set">Set exact value</option>
            <option value="adjust">Adjust by +/-</option>
          </Select>
          <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
        </div>])}
        {checkRow(useValue, 'Unit Value / Price (QAR)', [setUseValue, <Input key="v" type="number" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0.00" />])}
        {checkRow(useSite, 'Location / Custodian (Site)', [setUseSite, <Input key="s" value={site} onChange={(e) => setSite(e.target.value)} placeholder="Site / custodian" />])}
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="button" disabled={!anyField} onClick={apply} className="flex-1">Apply to {count} Item{count !== 1 ? 's' : ''}</Button>
        </div>
      </div>
    </Modal>
  );
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function toNum(val) {
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/[(),\s]/g, '');
  if (!cleaned || cleaned === '-') return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDate(val) {
  if (!val) return new Date().toISOString().slice(0, 10);
  const d = new Date(val);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return String(val).trim();
}

export function InventoryTab() {
  const {
    inventory,
    inventoryLogs,
    currentUser,
    staffAccounts,
    createInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    createInventoryLog,
    updateInventoryLog,
    deleteInventoryLog,
    custodyItems,
    custodyLogs,
    createCustodyItem,
    createCustodyLog,
    pushNotification,
  } = useApp();

  const [subTab, setSubTab] = useState('master');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [globalThreshold, setGlobalThreshold] = useState(10);
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [inventoryView, setInventoryView] = useState('summary');
  const [bulkOpen, setBulkOpen] = useState(false);

  const [itemModal, setItemModal] = useState(null);
  const [modalKey, setModalKey] = useState(0);
  const [custodyForm, setCustodyForm] = useState({ assetCode: '', itemName: '', category: 'Tool', serialNo: '', currentHolder: '', conditionNotes: '' });
  const [consumeItem, setConsumeItem] = useState(null);
  const [stockInModal, setStockInModal] = useState(false);
  const [returnEntry, setReturnEntry] = useState(null);
  const [editLogEntry, setEditLogEntry] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const fileRef = useRef(null);

  const metaStorageKey = 'lic_inventory_meta_v1';
  const [itemMeta, setItemMeta] = useState(() => {
    try {
      const saved = localStorage.getItem(metaStorageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const saveItemMeta = (code, metaPatch) => {
    if (!code) return;
    const key = String(code).trim().toUpperCase();
    setItemMeta((prev) => {
      const next = {
        ...prev,
        [key]: { ...(prev[key] || {}), ...metaPatch },
      };
      try {
        localStorage.setItem(metaStorageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const enrichedInventory = useMemo(() => {
    return inventory.map((item) => {
      const key = String(item.itemCode || '').trim().toUpperCase();
      const meta = itemMeta[key] || {};
      return {
        ...item,
        reportDate: item.reportDate || meta.reportDate || new Date().toISOString().slice(0, 10),
        site: item.site || meta.site || 'MAIN',
        uom: item.uom || item.unit || meta.uom || 'Pcs',
        openingQty: item.openingQty ?? meta.openingQty ?? 0,
        receivedQty: item.receivedQty ?? meta.receivedQty ?? 0,
        consumedQty: item.consumedQty ?? meta.consumedQty ?? 0,
        closingAmountQar: item.closingAmountQar ?? meta.closingAmountQar ?? 0,
      };
    });
  }, [inventory, itemMeta]);

  const logs = inventoryLogs || [];

  const monthLogs = useMemo(
    () => monthFilter ? logs.filter((entry) => String(entry.date || '').slice(0, 7) === monthFilter) : logs,
    [logs, monthFilter]
  );

  const monthMetrics = useMemo(() => {
    const result = new Map();
    monthLogs.forEach((entry) => {
      const key = String(entry.itemId || entry.itemCode);
      const metric = result.get(key) || { received: 0, consumed: 0, daily: {} };
      if (entry.type === 'Stock Received' || entry.type === 'Item Returned') metric.received += Number(entry.qty) || 0;
      if (entry.type === 'Consumption') {
        metric.consumed += Math.max(0, (Number(entry.qty) || 0) - (Number(entry.returnedQty) || 0));
        const day = Number(String(entry.date || '').slice(8, 10));
        if (day > 0) metric.daily[day] = (metric.daily[day] || 0) + (Number(entry.qty) || 0);
      }
      result.set(key, metric);
    });
    return result;
  }, [monthLogs]);

  const getMetrics = (item) => {
    const metric = monthMetrics.get(String(item.id)) || monthMetrics.get(String(item.itemCode)) || { received: 0, consumed: 0, daily: {} };
    if (!monthFilter) {
      return {
        received: Number(item.receivedQty) || 0,
        consumed: Number(item.consumedQty) || 0,
        tbc: Math.max(0, (Number(item.openingQty) || 0) + (Number(item.receivedQty) || 0) - (Number(item.consumedQty) || 0)),
        remaining: Number(item.currentQty) || 0,
        daily: metric.daily,
      };
    }
    return {
      received: metric.received,
      consumed: metric.consumed,
      tbc: Math.max(0, (Number(item.openingQty) || 0) + metric.received - metric.consumed),
      remaining: Number(item.currentQty) || 0,
      daily: metric.daily,
    };
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const lowStock = useMemo(
    () =>
      enrichedInventory.filter((i) => {
        const limit =
          i.minLimit !== undefined && i.minLimit !== null ? Number(i.minLimit) : globalThreshold;
        return Number(i.currentQty) <= limit;
      }),
    [enrichedInventory, globalThreshold]
  );

  const filteredInventory = useMemo(() => {
    return enrichedInventory.filter((i) => {
      if (categoryFilter !== 'All') {
        const cat = (i.scope || i.category || 'General').toLowerCase();
        if (cat !== categoryFilter.toLowerCase()) return false;
      }
      const limit = i.minLimit !== undefined && i.minLimit !== null ? Number(i.minLimit) : globalThreshold;
      if (statusFilter === 'low' && !(Number(i.currentQty) > 0 && Number(i.currentQty) <= limit)) return false;
      if (statusFilter === 'stock' && !(Number(i.currentQty) > limit)) return false;
      if (statusFilter === 'out' && Number(i.currentQty) !== 0) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (i.itemCode || '').toLowerCase().includes(q) ||
        (i.itemName || '').toLowerCase().includes(q) ||
        (i.scope || '').toLowerCase().includes(q) ||
        (i.site || '').toLowerCase().includes(q)
      );
    });
  }, [enrichedInventory, categoryFilter, search]);

  const selectedIds = useMemo(() => new Set(), []);
  const [selectionVersion, setSelectionVersion] = useState(0);
  selectedIds.version = selectionVersion;
  const toggleSelected = (id) => {
    if (selectedIds.has(id)) selectedIds.delete(id); else selectedIds.add(id);
    setSelectionVersion((v) => v + 1);
  };

  const stockInLogs = useMemo(
    () => monthLogs.filter((l) => l.type === 'Stock Received' || l.type === 'Item Returned'),
    [monthLogs]
  );

  const consumptionLogs = useMemo(
    () => monthLogs.filter((l) => l.type === 'Consumption'),
    [monthLogs]
  );

  const visibleSelected = filteredInventory.filter((i) => selectedIds.has(i.id));
  const allVisibleSelected = filteredInventory.length > 0 && visibleSelected.length === filteredInventory.length;
  const toggleSelectAll = () => {
    selectedIds.clear();
    if (!allVisibleSelected) filteredInventory.forEach((i) => selectedIds.add(i.id));
    setSelectionVersion((v) => v + 1);
  };

  const applyBulkEdit = async (patchFor) => {
    const targets = [...visibleSelected];
    await Promise.all(targets.map((item) => updateInventoryItem(item.id, patchFor(item))));
    showToast(`Bulk updated ${targets.length} item${targets.length !== 1 ? 's' : ''}.`);
    selectedIds.clear();
    setSelectionVersion((v) => v + 1);
    setBulkOpen(false);
  };

  const triggerLowStockAlert = (item, newQty) => {
    const limit =
      item.minLimit !== undefined && item.minLimit !== null ? Number(item.minLimit) : globalThreshold;
    if (newQty <= limit && pushNotification) {
      pushNotification(
        `Low Stock Alert: ${item.itemCode}`,
        `${item.itemName} is now ${newQty} ${item.uom || item.unit || 'Pcs'} (below limit ${limit}). Reminder queued to OP.helpdesk@lcsc.qa`
      );
    }
  };

  const toDbPayload = (data) => ({
    itemCode: String(data.itemCode || '').trim(),
    itemName: String(data.itemName || '').trim(),
    scope: data.scope || 'General',
    currentQty: Number(data.currentQty) || 0,
    minLimit:
      data.minLimit === '' || data.minLimit === null || data.minLimit === undefined
        ? 10
        : Number(data.minLimit) || 0,
    unit: data.uom || data.unit || 'Pcs',
    reportDate: data.reportDate || undefined,
    site: data.site || undefined,
    openingQty: data.openingQty === undefined ? undefined : Number(data.openingQty) || 0,
    receivedQty: data.receivedQty === undefined ? undefined : Number(data.receivedQty) || 0,
    consumedQty: data.consumedQty === undefined ? undefined : Number(data.consumedQty) || 0,
    closingAmountQar: data.closingAmountQar === undefined ? undefined : Number(data.closingAmountQar) || 0,
  });

  // Local mirror of every log entry, so history survives a Supabase hiccup.
  const logStorageKey = 'lic_inventory_logs_backup_v1';
  const mirrorLogsToLocalStorage = (updater) => {
    try {
      const saved = localStorage.getItem(logStorageKey);
      const current = saved ? JSON.parse(saved) : [];
      const next = updater(Array.isArray(current) ? current : []);
      localStorage.setItem(logStorageKey, JSON.stringify(next.slice(0, 500)));
    } catch {
      /* storage unavailable — Supabase remains the record */
    }
  };
  const persistLogEntry = (entry) => {
    mirrorLogsToLocalStorage((list) => [entry, ...list]);
    return Promise.resolve(createInventoryLog(entry)).catch((err) => {
      showToast(`Log saved locally — cloud sync failed (${err?.message || 'unknown'}).`);
      return null;
    });
  };
  const patchLogEntry = (id, patch) => {
    mirrorLogsToLocalStorage((list) =>
      list.map((l) => (String(l.id) === String(id) ? { ...l, ...patch } : l))
    );
    return updateInventoryLog(id, patch).catch((err) => {
      // keep the local edit visible even if the cloud write fails
      showToast(`Saved locally for log #${id} — cloud sync failed (${err?.message || 'unknown'}).`);
      return null;
    });
  };

  const buildLogEntry = (item, type, { qty, date, technician, ticketRef, notes, returnedQty = 0 }) => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    date: date || new Date().toISOString().slice(0, 10),
    itemId: item?.id ?? null,
    itemCode: item?.itemCode || '',
    itemName: item?.itemName || '',
    category: item?.scope || 'General',
    uom: item?.uom || item?.unit || 'Pcs',
    qty: Number(qty) || 0,
    returnedQty,
    technician: technician || currentUser?.fullName || 'Staff',
    ticketRef: ticketRef || '',
    notes: notes || '',
  });

  const handleSaveItem = async (form, keepOpenForNext = false) => {
    setError('');
    const cleanCode = String(form.itemCode || '').trim();
    if (itemModal === 'new') {
      const duplicate = inventory.find(
        (it) => String(it.itemCode || '').trim().toLowerCase() === cleanCode.toLowerCase()
      );
      if (duplicate) {
        setError(`Unable to add: Item Number "${cleanCode}" is already added.`);
        return false;
      }
    }

    const metaFields = {
      reportDate: form.reportDate || new Date().toISOString().slice(0, 10),
      site: form.site || 'MAIN',
      uom: form.uom || form.unit || 'Pcs',
      openingQty: Number(form.openingQty) || 0,
      receivedQty: Number(form.receivedQty) || 0,
      consumedQty: Number(form.consumedQty) || 0,
      closingAmountQar: Number(form.closingAmountQar) || 0,
    };

    try {
      const dbPayload = toDbPayload(form);
      if (itemModal === 'new') {
        await createInventoryItem(dbPayload);
        saveItemMeta(cleanCode, metaFields);
        showToast(`Added: ${cleanCode} — ${form.itemName}`);
        if (keepOpenForNext) {
          setModalKey((k) => k + 1);
          return true;
        }
      } else {
        await updateInventoryItem(itemModal.id, dbPayload);
        saveItemMeta(cleanCode, metaFields);
        showToast(`Updated: ${cleanCode} — ${form.itemName}`);
      }
      setItemModal(null);
      return true;
    } catch (err) {
      const detail = err?.message ? ` (${err.message})` : '';
      setError(`Unable to save item ${cleanCode}${detail}.`);
      return false;
    }
  };

  const handleConsumeSubmit = async ({ item, qty, date, technician, ticketRef, notes }) => {
    const amount = Number(qty) || 0;
    if (amount <= 0) return;
    const prevQty = Number(item.currentQty) || 0;
    const nextQty = Math.max(0, prevQty - amount);
    const nextConsumed = (Number(item.consumedQty) || 0) + amount;

    const entry = buildLogEntry(item, 'Consumption', { qty: amount, date, technician, ticketRef, notes });
    // Log first, then adjust stock — a failure on either cloud write must not
    // prevent the consumption record from appearing on screen.
    mirrorLogsToLocalStorage((list) => [entry, ...list]);
    createInventoryLog(entry).catch((err) =>
      showToast(`Consumption for ${item.itemCode} saved locally — cloud sync failed (${err?.message || 'unknown'}).`)
    );

    saveItemMeta(item.itemCode, {
      consumedQty: nextConsumed,
      reportDate: date || item.reportDate,
    });
    updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty, consumedQty: nextConsumed })).catch(
      () => {}
    );

    triggerLowStockAlert(item, nextQty);
    setConsumeItem(null);
    showToast(`Logged consumption of ${amount} ${entry.uom} for ${item.itemCode}.`);
  };

  const canManageCustody = ['Head', 'Head of Department', 'Supervisor', 'Admin'].includes(currentUser?.role) || currentUser?.team === 'Store';

  const handleCreateCustodyItem = async (event) => {
    event.preventDefault();
    if (!custodyForm.assetCode.trim() || !custodyForm.itemName.trim() || !custodyForm.currentHolder) return;
    const givenDate = new Date().toISOString().slice(0, 10);
    const item = await createCustodyItem({
      ...custodyForm,
      issuedBy: currentUser?.fullName || 'Store',
      givenDate,
      status: 'In Custody',
    });
    if (item) {
      await createCustodyLog({
        assetId: item.id,
        assetCode: item.assetCode,
        itemName: item.itemName,
        toStaff: item.currentHolder,
        givenDate,
        conditionNotes: item.conditionNotes,
        actionType: 'Issued',
      });
      setCustodyForm({ assetCode: '', itemName: '', category: 'Tool', serialNo: '', currentHolder: '', conditionNotes: '' });
      showToast(`Issued ${item.assetCode} to ${item.currentHolder}.`);
    }
  };

  const exportCustodyLogs = () => {
    const header = ['Asset Code', 'Item Name', 'Action', 'From Staff', 'To Staff', 'Given Date', 'Returned Date', 'Condition Notes'];
    const rows = custodyLogs.map((l) => [l.assetCode, l.itemName, l.actionType, l.fromStaff, l.toStaff, l.givenDate, l.returnedDate, `"${String(l.conditionNotes || '').replace(/"/g, '""')}"`]);
    const blob = new Blob([[header, ...rows].map((row) => row.join(',')).join('\\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'LIC_Custody_Transfer_Return_Log.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteLog = async (entry) => {
    if (!confirm(`Delete this ${entry.type.toLowerCase()} record for ${entry.itemCode}? Stock will be reconciled.`)) return;
    const item = enrichedInventory.find((i) => String(i.id) === String(entry.itemId) || i.itemCode === entry.itemCode);
    if (item) {
      const amount = Number(entry.qty) || 0;
      if (entry.type === 'Consumption') {
        const net = Math.max(0, amount - (Number(entry.returnedQty) || 0));
        await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: Number(item.currentQty) + net, consumedQty: Math.max(0, Number(item.consumedQty) - net) }));
      } else {
        const receivedBack = entry.type === 'Stock Received' ? amount : 0;
        await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: Math.max(0, Number(item.currentQty) - amount), receivedQty: Math.max(0, Number(item.receivedQty) - receivedBack) }));
      }
    }
    await deleteInventoryLog(entry.id);
    showToast(`Deleted ${entry.type.toLowerCase()} record for ${entry.itemCode}.`);
  };

  const handleStockInSubmit = async ({ itemId, entryType, qty, date, reference, notes }) => {
    const item = enrichedInventory.find((i) => String(i.id) === String(itemId));
    const amount = Number(qty) || 0;
    if (!item || amount <= 0) return;

    const nextQty = (Number(item.currentQty) || 0) + amount;
    const nextReceived = (Number(item.receivedQty) || 0) + amount;

    await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty, receivedQty: nextReceived }));
    saveItemMeta(item.itemCode, {
      receivedQty: nextReceived,
      reportDate: date || item.reportDate,
    });

    const entry = buildLogEntry(item, entryType, {
      qty: amount,
      date,
      ticketRef: reference,
      notes,
      technician: currentUser?.fullName || 'Storekeeper',
    });
    await persistLogEntry(entry);
    setStockInModal(false);
    showToast(`${entryType}: +${amount} ${entry.uom} added to ${item.itemCode}.`);
  };

  const handleReturnFromConsumption = async ({ logEntry, returnQty, date, notes }) => {
    const amount = Number(returnQty) || 0;
    const maxReturnable = (Number(logEntry.qty) || 0) - (Number(logEntry.returnedQty) || 0);
    if (amount <= 0 || amount > maxReturnable) return;

    const item = enrichedInventory.find(
      (i) => String(i.id) === String(logEntry.itemId) || i.itemCode === logEntry.itemCode
    );
    if (item) {
      const nextQty = (Number(item.currentQty) || 0) + amount;
      const nextConsumed = Math.max(0, (Number(item.consumedQty) || 0) - amount);
      await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty, consumedQty: nextConsumed }));
      saveItemMeta(item.itemCode, { consumedQty: nextConsumed });
    }

    const returnedQty = (Number(logEntry.returnedQty) || 0) + amount;
    const updatedNotes = [logEntry.notes, `Returned ${amount} on ${date}${notes ? `: ${notes}` : ''}`]
      .filter(Boolean)
      .join(' | ');
    await patchLogEntry(logEntry.id, { returnedQty, notes: updatedNotes });

    const returnRecord = buildLogEntry(item, 'Item Returned', {
      qty: amount,
      date,
      technician: logEntry.technician,
      ticketRef: logEntry.ticketRef || '',
      notes: notes || `Returned from consumption by ${logEntry.technician}`,
    });
    await persistLogEntry(returnRecord);
    setReturnEntry(null);
    showToast(`Returned ${amount} ${logEntry.uom} of ${logEntry.itemCode} back to stock.`);
  };

  const handleEditConsumptionLog = async ({ logEntry, newQty, date, technician, ticketRef, notes }) => {
    const updatedQty = Number(newQty) || 0;
    if (updatedQty <= 0) return;

    const oldNet = (Number(logEntry.qty) || 0) - (Number(logEntry.returnedQty) || 0);
    const newNet = Math.max(0, updatedQty - (Number(logEntry.returnedQty) || 0));
    const diff = newNet - oldNet;

    const item = enrichedInventory.find(
      (i) => String(i.id) === String(logEntry.itemId) || i.itemCode === logEntry.itemCode
    );
    if (item && diff !== 0) {
      const nextQty = Math.max(0, (Number(item.currentQty) || 0) - diff);
      const nextConsumed = Math.max(0, (Number(item.consumedQty) || 0) + diff);
      await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty, consumedQty: nextConsumed }));
      saveItemMeta(item.itemCode, { consumedQty: nextConsumed });
      triggerLowStockAlert(item, nextQty);
    }

    await patchLogEntry(logEntry.id, {
      qty: updatedQty,
      date,
      technician,
      ticketRef,
      notes,
    });
    setEditLogEntry(null);
    showToast(`Updated consumption record for ${logEntry.itemCode}.`);
  };

  const applyThresholdToAll = async () => {
    const limit = Number(globalThreshold) || 0;
    await Promise.all(
      enrichedInventory.map((item) =>
        updateInventoryItem(item.id, toDbPayload({ ...item, minLimit: limit }))
      )
    );
    showToast(`Updated OHD low-stock alert threshold to < ${limit} across all items.`);
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const headerIdx = lines.findIndex((l) => {
        const lower = l.toLowerCase();
        return lower.includes('item number') || lower.includes('item code') || lower.includes('product name');
      });
      if (headerIdx === -1) {
        setError('Could not find "Item Number" / "Product name" header row in CSV.');
        return;
      }
      const headers = parseCsvLine(lines[headerIdx]).map((h) => h.toLowerCase());
      const col = (keywords) => headers.findIndex((h) => keywords.some((k) => h.includes(k)));

      const idxDate = col(['report date', 'date']);
      const idxCode = col(['item number', 'item code']);
      const idxName = col(['product name', 'item name']);
      const idxSite = col(['site']);
      const idxStore = col(['store name', 'category', 'scope']);
      const idxOpen = col(['open stock', 'opening']);
      const idxUom = col(['uom', 'unit']);
      const idxRec = col(['qty received', 'received']);
      const idxCons = col(['qty consumption', 'consumption', 'consumed']);
      const idxClose = col(['qty closing', 'closing balance', 'current']);
      const idxAmt = col(['closing balance qar', 'amount closing']);

      let importedCount = 0;
      for (let r = headerIdx + 1; r < lines.length; r += 1) {
        const cells = parseCsvLine(lines[r]);
        const code = idxCode >= 0 ? cells[idxCode] : '';
        const name = idxName >= 0 ? cells[idxName] : '';
        if (!code && !name) continue;

        const rawStore = idxStore >= 0 && cells[idxStore] ? cells[idxStore] : 'General';
        const formattedStore =
          STORE_CATEGORIES.find((c) => c.toLowerCase() === rawStore.toLowerCase()) ||
          rawStore.charAt(0).toUpperCase() + rawStore.slice(1).toLowerCase();

        const openVal = idxOpen >= 0 ? toNum(cells[idxOpen]) : 0;
        const recVal = idxRec >= 0 ? toNum(cells[idxRec]) : 0;
        const consVal = idxCons >= 0 ? toNum(cells[idxCons]) : 0;
        const closeVal =
          idxClose >= 0 && cells[idxClose] !== ''
            ? toNum(cells[idxClose])
            : Math.max(0, openVal + recVal - consVal);

        const cleanCode = code || `ITEM-${r}`;
        const uomVal = (idxUom >= 0 && cells[idxUom]) || 'Pcs';
        const repDate = idxDate >= 0 ? normalizeDate(cells[idxDate]) : new Date().toISOString().slice(0, 10);
        const siteVal = (idxSite >= 0 && cells[idxSite]) || 'MAIN';
        const amtVal = idxAmt >= 0 ? toNum(cells[idxAmt]) : 0;

        const dbPayload = {
          itemCode: cleanCode,
          itemName: name || cleanCode,
          scope: formattedStore,
          currentQty: closeVal,
          minLimit: Number(globalThreshold) || 10,
          unit: uomVal,
          reportDate: repDate,
          site: siteVal,
          openingQty: openVal,
          receivedQty: recVal,
          consumedQty: consVal,
          closingAmountQar: amtVal,
        };

        const existing = inventory.find(
          (it) => String(it.itemCode || '').toLowerCase() === cleanCode.toLowerCase()
        );
        if (existing) {
          await updateInventoryItem(existing.id, dbPayload);
        } else {
          await createInventoryItem(dbPayload);
        }
        saveItemMeta(cleanCode, {
          reportDate: repDate,
          site: siteVal,
          uom: uomVal,
          openingQty: openVal,
          receivedQty: recVal,
          consumedQty: consVal,
          closingAmountQar: amtVal,
        });
        importedCount += 1;
      }
      showToast(`Imported ${importedCount} Store Master items from CSV.`);
    } catch {
      setError('Failed to parse CSV file. Ensure it is saved as CSV (Comma delimited).');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExportCsv = () => {
    const dailyHeaders = inventoryView === 'daily' && monthFilter
      ? Array.from({ length: 31 }, (_, day) => `${day + 1}-${monthFilter.slice(5, 7)}`)
      : [];
    const header = [
      'NO.',
      'Report Date',
      'Item Number',
      'Product name',
      'Site',
      'Store Name',
      'Open Stock',
      'UOM',
      'QTY Received',
      'QTY Consumption',
      'QTY Closing Balance',
      ...dailyHeaders,
      'TBC in ERP',
      'Remaining Stock',
      'Total Amount Closing Balance QAR',
      'Alert Limit',
    ];
    const rows = filteredInventory.map((i, idx) => [
      idx + 1,
      i.reportDate || new Date().toISOString().slice(0, 10),
      i.itemCode,
      `"${String(i.itemName || '').replace(/"/g, '""')}"`,
      i.site || 'MAIN',
      (i.scope || 'General').toUpperCase(),
      Number(i.openingQty || 0).toFixed(2),
      i.uom || i.unit || 'Pcs',
      Number(getMetrics(i).received || 0).toFixed(2),
      Number(getMetrics(i).consumed || 0).toFixed(2),
      Number(i.currentQty || 0).toFixed(2),
      ...(inventoryView === 'daily' && monthFilter
        ? Array.from({ length: 31 }, (_, day) => getMetrics(i).daily[day + 1] || '')
        : []),
      Number(getMetrics(i).tbc || 0).toFixed(2),
      Number(getMetrics(i).remaining || 0).toFixed(2),
      Number(i.closingAmountQar || 0).toFixed(2),
      i.minLimit ?? globalThreshold,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LCSC_Store_Master_${categoryFilter}_${monthFilter || 'all-months'}_${inventoryView}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}
      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {toast}
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-rose-300 text-sm font-semibold">
            <AlertTriangle size={16} /> Low Stock — Reorder Required ({lowStock.length} items below threshold)
          </div>
          <p className="text-xs text-rose-200/80 mt-1">
            {lowStock
              .slice(0, 8)
              .map((i) => `${i.itemCode} (${i.currentQty} ${i.uom || i.unit || 'Pcs'})`)
              .join(' · ')}
            {lowStock.length > 8 ? ` · +${lowStock.length - 8} more` : ''} — reminder queued to{' '}
            <strong>OP.helpdesk@lcsc.qa</strong> (cc r.manzur@lcsc.qa)
          </p>
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'master', label: `Stock Master Balance (${enrichedInventory.length})` },
            { id: 'consumption', label: `Consumption Log (${consumptionLogs.length})` },
            { id: 'stocklog', label: `Stock In / Return Log (${stockInLogs.length})` },
            { id: 'custody', label: `Assigned Tools & Vehicles (${custodyItems.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                subTab === t.id
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs">
            <span className="text-slate-400">OHD Alert Below:</span>
            <input
              type="number"
              min="1"
              value={globalThreshold}
              onChange={(e) => setGlobalThreshold(Number(e.target.value) || 0)}
              className="w-12 rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-center text-slate-100"
            />
            <button
              type="button"
              onClick={applyThresholdToAll}
              className="text-[11px] text-sky-400 hover:text-sky-300 font-medium pl-1"
              title="Apply this minimum threshold to all store items"
            >
              Apply All
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> Import Store CSV
          </Button>
          <Button variant="ghost" size="sm" onClick={handleExportCsv}>
            <Download size={13} /> Export CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {STORE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
                categoryFilter === cat
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Item Number / Product…"
            className="rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 w-52"
          />
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-lg bg-slate-800/70 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100"
            aria-label="Filter inventory by month"
          />
          <button
            type="button"
            onClick={() => setMonthFilter('')}
            className={`rounded-lg border px-2.5 py-1.5 text-xs ${!monthFilter ? 'border-sky-500/40 bg-sky-500/15 text-sky-300' : 'border-slate-700 text-slate-400 hover:text-slate-200'}`}
          >
            All Months
          </button>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs py-1.5 w-auto">
            <option value="">All Statuses</option>
            <option value="low">Low Stock · Alert OHD</option>
            <option value="stock">In Stock</option>
            <option value="out">Out of Stock (0)</option>
          </Select>
          <div className="hidden sm:flex items-center rounded-lg border border-slate-700 bg-slate-900/80 p-0.5">
            <button type="button" onClick={() => setInventoryView('summary')} className={`px-2.5 py-1.5 text-xs rounded-md ${inventoryView === 'summary' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400'}`}>Summary View</button>
            <button type="button" onClick={() => setInventoryView('daily')} disabled={!monthFilter} className={`px-2.5 py-1.5 text-xs rounded-md ${inventoryView === 'daily' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 disabled:opacity-40'}`}>Daily Sheet</button>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setStockInModal(true)}>
            <ArrowUpCircle size={14} className="text-emerald-400" /> Stock In / Return
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setError('');
              setItemModal('new');
            }}
          >
            <Plus size={14} /> Add Store Item
          </Button>
        </div>
      </div>

      {subTab === 'master' && visibleSelected.length > 0 && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-sky-500/40 bg-slate-900/95 shadow-xl shadow-sky-500/10 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap backdrop-blur">
          <span className="text-xs font-semibold text-sky-300">{visibleSelected.length} item{visibleSelected.length !== 1 ? 's' : ''} selected</span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => { selectedIds.clear(); setSelectionVersion((v) => v + 1); }}>Clear Selection</Button>
            <Button variant="primary" size="sm" onClick={() => setBulkOpen(true)}>Bulk Edit Selected</Button>
          </div>
        </div>
      )}

      {subTab === 'master' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {filteredInventory.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No store items in this category"
                subtitle="Import your Store Master CSV or click + Add Store Item to get started."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[1150px]">
                <thead className="bg-slate-900/95 text-slate-300 border-b border-slate-800">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">
                      <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} className="h-4 w-4 accent-sky-500" aria-label="Select all visible items" />
                    </th>
                    <th className="px-3 py-2.5 font-medium">NO.</th>
                    <th className="px-3 py-2.5 font-medium">Report Date</th>
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Product Name</th>
                    <th className="px-3 py-2.5 font-medium">Site</th>
                    <th className="px-3 py-2.5 font-medium">Store Name</th>
                    <th className="px-3 py-2.5 font-medium text-right">Open Stock</th>
                    <th className="px-3 py-2.5 font-medium">UOM</th>
                    <th className="px-3 py-2.5 font-medium text-right">QTY Received</th>
                    <th className="px-3 py-2.5 font-medium text-right">QTY Consumption</th>
                    <th className="px-3 py-2.5 font-medium text-right">QTY Closing Balance</th>
                    {inventoryView === 'daily' && monthFilter && Array.from({ length: 31 }, (_, day) => (
                      <th key={`day-head-${day + 1}`} className="px-2 py-2.5 font-medium text-center whitespace-nowrap">{day + 1}-{monthFilter.slice(5, 7)}</th>
                    ))}
                    <th className="px-3 py-2.5 font-medium text-right">TBC in ERP</th>
                    <th className="px-3 py-2.5 font-medium text-right">Remaining Stock</th>
                    <th className="px-3 py-2.5 font-medium text-center">Alert Limit</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredInventory.map((i, idx) => {
                    const limit =
                      i.minLimit !== undefined && i.minLimit !== null
                        ? Number(i.minLimit)
                        : globalThreshold;
                    const isLow = Number(i.currentQty) <= limit;
                    const metrics = getMetrics(i);
                    return (
                      <tr key={i.id} className={`hover:bg-slate-800/35 ${isLow ? 'bg-rose-500/5' : ''}`}>
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={selectedIds.has(i.id)} onChange={() => toggleSelected(i.id)} className="h-4 w-4 accent-sky-500" aria-label={`Select ${i.itemCode}`} />
                        </td>
                        <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 text-slate-400 whitespace-nowrap">
                          {i.reportDate || '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-sky-300 whitespace-nowrap">
                          {i.itemCode}
                        </td>
                        <td className="px-3 py-2 text-slate-100 max-w-[260px]" title={i.itemName}>
                          {i.itemName}
                        </td>
                        <td className="px-3 py-2 text-slate-400">{i.site || 'MAIN'}</td>
                        <td className="px-3 py-2">
                          <Badge className="bg-slate-800 text-slate-300 border-slate-700">
                            {(i.scope || 'General').toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right text-slate-300">
                          {Number(i.openingQty || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-slate-400">{i.uom || i.unit || 'Pcs'}</td>
                        <td className="px-3 py-2 text-right text-emerald-300">
                          {Number(i.receivedQty || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right text-amber-300">
                          {Number(i.consumedQty || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-slate-100">
                          {Number(i.currentQty || 0).toFixed(2)}
                        </td>
                        {inventoryView === 'daily' && monthFilter && Array.from({ length: 31 }, (_, day) => {
                          const consumed = metrics.daily[day + 1] || 0;
                          return <td key={`day-${i.id}-${day + 1}`} className={`px-2 py-2 text-center ${consumed ? 'bg-emerald-500/20 text-emerald-300 font-semibold' : 'text-slate-700'}`}>{consumed ? consumed : '—'}</td>;
                        })}
                        <td className="px-3 py-2 text-right text-sky-300">{Number(metrics.tbc || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-300">{Number(metrics.remaining || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-center text-slate-400">&lt; {limit}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {isLow ? (
                            <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/40">
                              Low Stock · Alert OHD
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/40">
                              In Stock
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setConsumeItem(i)}
                              disabled={Number(i.currentQty) <= 0}
                              className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 disabled:opacity-40 inline-flex items-center gap-1"
                              title="Issue item to consumption log"
                            >
                              <ArrowDownCircle size={12} /> Consume
                            </button>
                            <button
                              onClick={() => {
                                setError('');
                                setItemModal(i);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                              title="Edit item & alert limit"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete ${i.itemCode} (${i.itemName})?`)) {
                                  deleteInventoryItem(i.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Delete item"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'consumption' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {consumptionLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowDownCircle}
                title="No consumption logged yet"
                subtitle="Click the Consume button on any item in Stock Master Balance to log usage here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[980px]">
                <thead className="bg-slate-900/95 text-slate-300 border-b border-slate-800">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Product Name</th>
                    <th className="px-3 py-2.5 font-medium">Store</th>
                    <th className="px-3 py-2.5 font-medium text-right">Consumed Qty</th>
                    <th className="px-3 py-2.5 font-medium text-right">Returned Qty</th>
                    <th className="px-3 py-2.5 font-medium text-right">Net Used</th>
                    <th className="px-3 py-2.5 font-medium">Used By (Technician)</th>
                    <th className="px-3 py-2.5 font-medium">Ticket / Location</th>
                    <th className="px-3 py-2.5 font-medium">Notes</th>
                    <th className="px-3 py-2.5 font-medium text-right">Return / Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {consumptionLogs.map((entry) => {
                    const returned = Number(entry.returnedQty) || 0;
                    const netUsed = Math.max(0, (Number(entry.qty) || 0) - returned);
                    const canReturn = netUsed > 0;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-800/35">
                        <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{entry.date}</td>
                        <td className="px-3 py-2 font-mono text-sky-300">{entry.itemCode}</td>
                        <td className="px-3 py-2 text-slate-100">{entry.itemName}</td>
                        <td className="px-3 py-2 text-slate-400">{entry.category}</td>
                        <td className="px-3 py-2 text-right font-semibold text-amber-300">
                          {entry.qty} {entry.uom}
                        </td>
                        <td className="px-3 py-2 text-right text-emerald-300">
                          {returned > 0 ? `${returned} ${entry.uom}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-slate-100">
                          {netUsed} {entry.uom}
                        </td>
                        <td className="px-3 py-2 text-sky-200 font-medium">{entry.technician}</td>
                        <td className="px-3 py-2 text-slate-300">{entry.ticketRef || '—'}</td>
                        <td className="px-3 py-2 text-slate-400 max-w-[200px] truncate" title={entry.notes}>
                          {entry.notes || '—'}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {canReturn && (
                              <button
                                onClick={() => setReturnEntry(entry)}
                                className="px-2 py-1 rounded text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 inline-flex items-center gap-1"
                                title="Return unused items back to store stock"
                              >
                                <RotateCcw size={11} /> Return
                              </button>
                            )}
                            <button
                              onClick={() => setEditLogEntry(entry)}
                              className="px-2 py-1 rounded text-[11px] text-slate-300 hover:text-sky-300 hover:bg-sky-500/10 inline-flex items-center gap-1"
                              title="Edit consumption entry"
                            >
                              <Pencil size={11} /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteLog(entry)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Delete log and reconcile stock"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'stocklog' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {stockInLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowUpCircle}
                title="No stock receipts or returns logged yet"
                subtitle="Use Stock In / Return to record newly received materials or returned items."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[850px]">
                <thead className="bg-slate-900/95 text-slate-300 border-b border-slate-800">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Entry Type</th>
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Product Name</th>
                    <th className="px-3 py-2.5 font-medium">Store</th>
                    <th className="px-3 py-2.5 font-medium text-right">Qty Added</th>
                    <th className="px-3 py-2.5 font-medium">Logged By</th>
                    <th className="px-3 py-2.5 font-medium">PO / Ticket Ref</th>
                    <th className="px-3 py-2.5 font-medium">Notes</th>
                    <th className="px-3 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {stockInLogs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-800/35">
                      <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{entry.date}</td>
                      <td className="px-3 py-2">
                        <Badge
                          className={
                            entry.type === 'Item Returned'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          }
                        >
                          {entry.type}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-sky-300">{entry.itemCode}</td>
                      <td className="px-3 py-2 text-slate-100">{entry.itemName}</td>
                      <td className="px-3 py-2 text-slate-400">{entry.category}</td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-300">
                        +{entry.qty} {entry.uom}
                      </td>
                      <td className="px-3 py-2 text-slate-300">{entry.technician}</td>
                      <td className="px-3 py-2 text-slate-400">{entry.ticketRef || '—'}</td>
                      <td className="px-3 py-2 text-slate-400">{entry.notes || '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => handleDeleteLog(entry)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10" title="Delete log and reconcile stock">
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'custody' && (
        <div className="space-y-3">
          {canManageCustody && (
            <form onSubmit={handleCreateCustodyItem} className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end">
              <Field label="Asset Code" required><Input value={custodyForm.assetCode} onChange={(e) => setCustodyForm((f) => ({ ...f, assetCode: e.target.value }))} placeholder="TOOL-001" /></Field>
              <Field label="Item Name" required><Input value={custodyForm.itemName} onChange={(e) => setCustodyForm((f) => ({ ...f, itemName: e.target.value }))} placeholder="Radio / Buggy key" /></Field>
              <Field label="Category"><Select value={custodyForm.category} onChange={(e) => setCustodyForm((f) => ({ ...f, category: e.target.value }))}>{['Tool', 'Radio / Comms', 'Vehicle / Buggy', 'Key / Access', 'PPE / Equipment'].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Issue To" required><Select value={custodyForm.currentHolder} onChange={(e) => setCustodyForm((f) => ({ ...f, currentHolder: e.target.value }))}><option value="">Select staff</option>{staffAccounts.filter((a) => a.active).map((a) => <option key={a.id} value={a.fullName}>{a.fullName}</option>)}</Select></Field>
              <Field label="Serial / Reg."><Input value={custodyForm.serialNo} onChange={(e) => setCustodyForm((f) => ({ ...f, serialNo: e.target.value }))} /></Field>
              <Field label="Condition"><Input value={custodyForm.conditionNotes} onChange={(e) => setCustodyForm((f) => ({ ...f, conditionNotes: e.target.value }))} placeholder="Good" /></Field>
              <Button type="submit" className="sm:col-span-2 lg:col-span-1">Issue Item</Button>
            </form>
          )}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800"><span className="text-xs font-semibold text-slate-200">Custody Transfer &amp; Return Log</span><Button variant="ghost" size="sm" onClick={exportCustodyLogs}><Download size={13} /> Export CSV</Button></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-xs"><thead className="bg-slate-900/95 text-slate-300"><tr className="text-left"><th className="px-3 py-2">Asset</th><th className="px-3 py-2">Item</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Current Holder</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Given Date</th><th className="px-3 py-2">Condition</th></tr></thead><tbody className="divide-y divide-slate-800/70">{custodyItems.map((item) => <tr key={item.id}><td className="px-3 py-2 font-mono text-sky-300">{item.assetCode}</td><td className="px-3 py-2 text-slate-100">{item.itemName}</td><td className="px-3 py-2 text-slate-400">{item.category}</td><td className="px-3 py-2 text-slate-300">{item.currentHolder || 'Store'}</td><td className="px-3 py-2"><Badge className="bg-slate-800 text-slate-300 border-slate-700">{item.status}</Badge></td><td className="px-3 py-2 text-slate-400">{item.givenDate || '—'}</td><td className="px-3 py-2 text-slate-400">{item.conditionNotes || '—'}</td></tr>)}</tbody></table></div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-xs"><thead className="bg-slate-900/95 text-slate-300"><tr className="text-left"><th className="px-3 py-2">Asset Code</th><th className="px-3 py-2">Item</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">From Staff</th><th className="px-3 py-2">Transferred To</th><th className="px-3 py-2">Given Date</th><th className="px-3 py-2">Returned Date</th><th className="px-3 py-2">Condition</th></tr></thead><tbody className="divide-y divide-slate-800/70">{custodyLogs.map((log) => <tr key={log.id}><td className="px-3 py-2 font-mono text-sky-300">{log.assetCode}</td><td className="px-3 py-2 text-slate-100">{log.itemName}</td><td className="px-3 py-2 text-slate-300">{log.actionType}</td><td className="px-3 py-2 text-slate-400">{log.fromStaff || '—'}</td><td className="px-3 py-2 text-slate-300">{log.toStaff || '—'}</td><td className="px-3 py-2 text-slate-400">{log.givenDate || '—'}</td><td className="px-3 py-2 text-slate-400">{log.returnedDate || '—'}</td><td className="px-3 py-2 text-slate-400">{log.conditionNotes || '—'}</td></tr>)}</tbody></table></div></div>
        </div>
      )}

      {bulkOpen && visibleSelected.length > 0 && (
        <BulkEditModal
          count={visibleSelected.length}
          onClose={() => setBulkOpen(false)}
          onApply={applyBulkEdit}
        />
      )}

      {itemModal && (
        <StoreItemModal
          key={`${itemModal === 'new' ? 'new' : itemModal.id}-${modalKey}`}
          open
          initial={itemModal === 'new' ? null : itemModal}
          defaultThreshold={globalThreshold}
          onClose={() => {
            setError('');
            setItemModal(null);
          }}
          onSubmit={handleSaveItem}
          error={error}
          toast={toast}
        />
      )}

      {consumeItem && (
        <ConsumeStockModal
          item={consumeItem}
          currentUser={currentUser}
          staffAccounts={staffAccounts}
          onClose={() => setConsumeItem(null)}
          onSubmit={handleConsumeSubmit}
        />
      )}

      {stockInModal && (
        <StockInModal
          inventory={enrichedInventory}
          onClose={() => setStockInModal(false)}
          onSubmit={handleStockInSubmit}
        />
      )}

      {returnEntry && (
        <ReturnFromConsumptionModal
          logEntry={returnEntry}
          onClose={() => setReturnEntry(null)}
          onSubmit={handleReturnFromConsumption}
        />
      )}

      {editLogEntry && (
        <EditConsumptionModal
          logEntry={editLogEntry}
          staffAccounts={staffAccounts}
          onClose={() => setEditLogEntry(null)}
          onSubmit={handleEditConsumptionLog}
        />
      )}
    </div>
  );
}

function StoreItemModal({ open, initial, defaultThreshold, onClose, onSubmit, error, toast }) {
  const [form, setForm] = useState(
    initial
      ? {
          reportDate: initial.reportDate || new Date().toISOString().slice(0, 10),
          itemCode: initial.itemCode || '',
          itemName: initial.itemName || '',
          site: initial.site || 'MAIN',
          scope: initial.scope || 'Civil',
          uom: initial.uom || initial.unit || 'Pcs',
          openingQty: initial.openingQty ?? 0,
          receivedQty: initial.receivedQty ?? 0,
          consumedQty: initial.consumedQty ?? 0,
          currentQty: initial.currentQty ?? 0,
          closingAmountQar: initial.closingAmountQar ?? 0,
          minLimit: initial.minLimit ?? defaultThreshold,
        }
      : { ...emptyItemForm, minLimit: defaultThreshold }
  );
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.itemCode.trim() && form.itemName.trim();

  const handleAction = async (keepOpenForNext) => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onSubmit(form, keepOpenForNext);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Store Item — ${initial.itemCode}` : 'Add Store Master Item'}
      maxWidth="max-w-lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAction(false);
        }}
        className="space-y-3"
      >
        {toast && !error && (
          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {toast}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label="Item Number" required>
            <Input
              value={form.itemCode}
              onChange={(e) => set('itemCode', e.target.value)}
              placeholder="e.g. CIVL-000023"
              disabled={!!initial}
              autoFocus={!initial}
            />
          </Field>
          <Field label="Store Name / Category" required>
            <Select value={form.scope} onChange={(e) => set('scope', e.target.value)}>
              {STORE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="UOM">
            <Select value={form.uom} onChange={(e) => set('uom', e.target.value)}>
              {['Pcs', 'Mtr', 'Set', 'Box', 'Kg', 'Ltr', 'Roll'].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Product Name" required>
          <Input
            value={form.itemName}
            onChange={(e) => set('itemName', e.target.value)}
            placeholder="e.g. Galvanized steel L plate 150MM x 20mm"
          />
        </Field>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Field label="Site">
            <Input value={form.site} onChange={(e) => set('site', e.target.value)} />
          </Field>
          <Field label="Report Date">
            <Input
              type="date"
              value={form.reportDate}
              onChange={(e) => set('reportDate', e.target.value)}
            />
          </Field>
          <Field label="OHD Alert Below" hint="Default: 10">
            <Input
              type="number"
              min="0"
              value={form.minLimit}
              onChange={(e) => set('minLimit', e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Field label="Open Stock">
            <Input
              type="number"
              step="0.01"
              value={form.openingQty}
              onChange={(e) => {
                const openVal = Number(e.target.value) || 0;
                const nextClose = Math.max(
                  0,
                  openVal + (Number(form.receivedQty) || 0) - (Number(form.consumedQty) || 0)
                );
                setForm((f) => ({ ...f, openingQty: e.target.value, currentQty: nextClose }));
              }}
            />
          </Field>
          <Field label="QTY Received">
            <Input
              type="number"
              step="0.01"
              value={form.receivedQty}
              onChange={(e) => {
                const recVal = Number(e.target.value) || 0;
                const nextClose = Math.max(
                  0,
                  (Number(form.openingQty) || 0) + recVal - (Number(form.consumedQty) || 0)
                );
                setForm((f) => ({ ...f, receivedQty: e.target.value, currentQty: nextClose }));
              }}
            />
          </Field>
          <Field label="QTY Consumed">
            <Input
              type="number"
              step="0.01"
              value={form.consumedQty}
              onChange={(e) => {
                const consVal = Number(e.target.value) || 0;
                const nextClose = Math.max(
                  0,
                  (Number(form.openingQty) || 0) + (Number(form.receivedQty) || 0) - consVal
                );
                setForm((f) => ({ ...f, consumedQty: e.target.value, currentQty: nextClose }));
              }}
            />
          </Field>
          <Field label="Closing Balance" required>
            <Input
              type="number"
              step="0.01"
              value={form.currentQty}
              onChange={(e) => set('currentQty', e.target.value)}
            />
          </Field>
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          {!initial && (
            <Button
              type="button"
              variant="secondary"
              disabled={!valid || saving}
              onClick={() => handleAction(true)}
              className="flex-1"
            >
              <Plus size={15} /> {saving ? 'Saving…' : 'Add & Next'}
            </Button>
          )}
          <Button type="submit" disabled={!valid || saving} className="flex-1">
            <Plus size={15} /> {saving ? 'Saving…' : initial ? 'Save Changes' : 'Add Item'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ConsumeStockModal({ item, currentUser, staffAccounts, onClose, onSubmit }) {
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [technician, setTechnician] = useState(currentUser?.fullName || '');
  const [ticketRef, setTicketRef] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const maxAvail = Number(item.currentQty) || 0;
  const remaining = Math.max(0, maxAvail - (Number(qty) || 0));
  const limit = Number(item.minLimit ?? 10);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((Number(qty) || 0) <= 0 || (Number(qty) || 0) > maxAvail) return;
    setSaving(true);
    try {
      await onSubmit({ item, qty, date, technician, ticketRef, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Consume Item — ${item.itemCode}`}
      subtitle={`${item.itemName} · Available: ${maxAvail} ${item.uom || item.unit || 'Pcs'}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Quantity Consumed (${item.uom || 'Pcs'})`} required>
            <Input
              type="number"
              min="0.01"
              max={maxAvail}
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Consumption Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Used By (Technician)" required>
            <Select value={technician} onChange={(e) => setTechnician(e.target.value)}>
              {currentUser?.fullName && (
                <option value={currentUser.fullName}>{currentUser.fullName}</option>
              )}
              {(staffAccounts || [])
                .filter((a) => a.active && a.fullName !== currentUser?.fullName)
                .map((a) => (
                  <option key={a.id} value={a.fullName}>
                    {a.fullName} ({a.role})
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Ticket # / Building Location">
            <Input
              value={ticketRef}
              onChange={(e) => setTicketRef(e.target.value)}
              placeholder="e.g. LIC-1008 · Paddock"
            />
          </Field>
        </div>

        <Field label="Work Notes">
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional purpose or job details"
          />
        </Field>

        <div className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-slate-300">
          Closing Balance after consumption:{' '}
          <strong className="text-slate-100">
            {remaining.toFixed(2)} {item.uom || item.unit || 'Pcs'}
          </strong>
          {remaining <= limit && (
            <span className="block text-rose-300 mt-0.5">
              Below alert limit (&lt; {limit}) — will notify OP.helpdesk@lcsc.qa
            </span>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving || (Number(qty) || 0) <= 0 || (Number(qty) || 0) > maxAvail}
            className="flex-1"
          >
            <ArrowDownCircle size={15} /> {saving ? 'Logging…' : 'Confirm & Log Consumption'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StockInModal({ inventory, onClose, onSubmit }) {
  const [itemId, setItemId] = useState(inventory[0]?.id || '');
  const [entryType, setEntryType] = useState('Stock Received');
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!itemId || (Number(qty) || 0) <= 0) return;
    setSaving(true);
    try {
      await onSubmit({ itemId, entryType, qty, date, reference, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Stock In / Material Return"
      subtitle="Automatically adds quantity to Closing Balance and records in Stock Log"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Store Item" required>
          <Select value={itemId} onChange={(e) => setItemId(e.target.value)}>
            {inventory.map((i) => (
              <option key={i.id} value={i.id}>
                {i.itemCode} — {i.itemName} (Bal: {i.currentQty} {i.uom || 'Pcs'})
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="Entry Type" required>
            <Select value={entryType} onChange={(e) => setEntryType(e.target.value)}>
              <option value="Stock Received">Stock Received</option>
              <option value="Item Returned">Item Returned</option>
            </Select>
          </Field>
          <Field label="Quantity" required>
            <Input
              type="number"
              min="0.01"
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </Field>
          <Field label="Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <Field label="PO / Delivery Note / Ticket Ref">
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. PO-2026-104 or LIC-1005"
          />
        </Field>

        <Field label="Notes">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !itemId} className="flex-1">
            <ArrowUpCircle size={15} /> {saving ? 'Saving…' : 'Add to Stock'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ReturnFromConsumptionModal({ logEntry, onClose, onSubmit }) {
  const maxReturnable = Math.max(0, (Number(logEntry.qty) || 0) - (Number(logEntry.returnedQty) || 0));
  const [returnQty, setReturnQty] = useState(maxReturnable);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((Number(returnQty) || 0) <= 0 || (Number(returnQty) || 0) > maxReturnable) return;
    setSaving(true);
    try {
      await onSubmit({ logEntry, returnQty, date, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Return Unused Material — ${logEntry.itemCode}`}
      subtitle={`Issued ${logEntry.qty} ${logEntry.uom} to ${logEntry.technician} · Max returnable: ${maxReturnable} ${logEntry.uom}`}
      maxWidth="max-w-sm"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Qty Returned (${logEntry.uom})`} required>
            <Input
              type="number"
              min="0.01"
              max={maxReturnable}
              step="any"
              value={returnQty}
              onChange={(e) => setReturnQty(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Return Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Return Reason / Notes">
          <Input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Unused balance returned to store"
          />
        </Field>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving || (Number(returnQty) || 0) <= 0 || (Number(returnQty) || 0) > maxReturnable}
            className="flex-1"
          >
            <RotateCcw size={14} /> {saving ? 'Returning…' : 'Confirm Return'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditConsumptionModal({ logEntry, staffAccounts, onClose, onSubmit }) {
  const [newQty, setNewQty] = useState(logEntry.qty);
  const [date, setDate] = useState(logEntry.date);
  const [technician, setTechnician] = useState(logEntry.technician);
  const [ticketRef, setTicketRef] = useState(logEntry.ticketRef || '');
  const [notes, setNotes] = useState(logEntry.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((Number(newQty) || 0) <= 0) return;
    setSaving(true);
    try {
      await onSubmit({ logEntry, newQty, date, technician, ticketRef, notes });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit Consumption — ${logEntry.itemCode}`}
      subtitle="Adjusting quantity automatically reconciles the Store Master balance"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Consumed Qty (${logEntry.uom})`} required>
            <Input
              type="number"
              min="0.01"
              step="any"
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
            />
          </Field>
          <Field label="Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Used By (Technician)">
            <Select value={technician} onChange={(e) => setTechnician(e.target.value)}>
              <option value={logEntry.technician}>{logEntry.technician}</option>
              {(staffAccounts || [])
                .filter((a) => a.active && a.fullName !== logEntry.technician)
                .map((a) => (
                  <option key={a.id} value={a.fullName}>
                    {a.fullName}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Ticket # / Location">
            <Input value={ticketRef} onChange={(e) => setTicketRef(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="flex-1">
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
