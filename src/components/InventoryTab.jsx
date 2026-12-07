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
    pushNotification,
  } = useApp();

  const [subTab, setSubTab] = useState('master'); // 'master' | 'stocklog' | 'consumption'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [globalThreshold, setGlobalThreshold] = useState(10);

  const [itemModal, setItemModal] = useState(null); // null | 'new' | item
  const [modalKey, setModalKey] = useState(0);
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

  const stockInLogs = useMemo(
    () => logs.filter((l) => l.type === 'Stock Received' || l.type === 'Item Returned'),
    [logs]
  );

  const consumptionLogs = useMemo(
    () => logs.filter((l) => l.type === 'Consumption'),
    [logs]
  );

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

  // Sends only the 6 core database columns so Supabase never rejects inserts/updates,
  // while saving extended Store Master columns cleanly in itemMeta.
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

    await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty }));
    saveItemMeta(item.itemCode, {
      consumedQty: nextConsumed,
      reportDate: date || item.reportDate,
    });

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'Consumption',
      date: date || new Date().toISOString().slice(0, 10),
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      category: item.scope || 'General',
      uom: item.uom || item.unit || 'Pcs',
      qty: amount,
      returnedQty: 0,
      technician: technician || currentUser?.fullName || 'Staff',
      ticketRef: ticketRef || '',
      notes: notes || '',
    };
    await createInventoryLog(entry);
    triggerLowStockAlert(item, nextQty);
    setConsumeItem(null);
    showToast(`Logged consumption of ${amount} ${entry.uom} for ${item.itemCode}.`);
  };

  const handleStockInSubmit = async ({ itemId, entryType, qty, date, reference, notes }) => {
    const item = enrichedInventory.find((i) => String(i.id) === String(itemId));
    const amount = Number(qty) || 0;
    if (!item || amount <= 0) return;

    const nextQty = (Number(item.currentQty) || 0) + amount;
    const nextReceived = (Number(item.receivedQty) || 0) + amount;

    await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty }));
    saveItemMeta(item.itemCode, {
      receivedQty: nextReceived,
      reportDate: date || item.reportDate,
    });

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: entryType,
      date: date || new Date().toISOString().slice(0, 10),
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      category: item.scope || 'General',
      uom: item.uom || item.unit || 'Pcs',
      qty: amount,
      technician: currentUser?.fullName || 'Storekeeper',
      ticketRef: reference || '',
      notes: notes || '',
    };
    await createInventoryLog(entry);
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
      await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty }));
      saveItemMeta(item.itemCode, { consumedQty: nextConsumed });
    }

    const returnedQty = (Number(logEntry.returnedQty) || 0) + amount;
    const updatedNotes = [logEntry.notes, `Returned ${amount} on ${date}${notes ? `: ${notes}` : ''}`]
      .filter(Boolean)
      .join(' | ');
    await updateInventoryLog(logEntry.id, { returnedQty, notes: updatedNotes });

    const returnRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: 'Item Returned',
      date: date || new Date().toISOString().slice(0, 10),
      itemId: logEntry.itemId,
      itemCode: logEntry.itemCode,
      itemName: logEntry.itemName,
      category: logEntry.category || 'General',
      uom: logEntry.uom || 'Pcs',
      qty: amount,
      technician: logEntry.technician,
      ticketRef: logEntry.ticketRef || '',
      notes: notes || `Returned from consumption by ${logEntry.technician}`,
    };

    await createInventoryLog(returnRecord);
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
      await updateInventoryItem(item.id, toDbPayload({ ...item, currentQty: nextQty }));
      saveItemMeta(item.itemCode, { consumedQty: nextConsumed });
      triggerLowStockAlert(item, nextQty);
    }

    await updateInventoryLog(logEntry.id, {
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
      Number(i.receivedQty || 0).toFixed(2),
      Number(i.consumedQty || 0).toFixed(2),
      Number(i.currentQty || 0).toFixed(2),
      Number(i.closingAmountQar || 0).toFixed(2),
      i.minLimit ?? globalThreshold,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LCSC_Store_Master_${categoryFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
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

      {/* Top Controls: Sub-Views + Threshold Criteria + Import/Export */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'master', label: `Stock Master Balance (${enrichedInventory.length})` },
            { id: 'consumption', label: `Consumption Log (${consumptionLogs.length})` },
            { id: 'stocklog', label: `Stock In / Return Log (${stockInLogs.length})` },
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

      {/* Store Category Filter Pills & Action Buttons */}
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

      {/* VIEW 1: STOCK MASTER BALANCE (Matches Store Master Report Format) */}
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
                    return (
                      <tr key={i.id} className={`hover:bg-slate-800/35 ${isLow ? 'bg-rose-500/5' : ''}`}>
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

      {/* VIEW 2: CONSUMPTION LOG (With Return & Edit Buttons) */}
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

      {/* VIEW 3: STOCK IN / RETURN LOG */}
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODALS */}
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
          <Inputvalue={notes}
onChange={(e) => setNotes(e.target.value)}
placeholder="e.g. Unused balance returned to store"/>
  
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

