import { useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Trash2,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Pencil,
  Upload,
  Download,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal, Field, Input, Select, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';

const CATEGORIES = ['All', 'Civil', 'Electrical', 'Plumbing', 'HVAC', 'Mechanical', 'IT / ELV', 'General'];
const UNITS = ['pcs', 'mtr', 'boxes', 'litres', 'kg', 'rolls', 'sets'];

const LOGS_STORAGE_KEY = 'lic_inventory_tx_logs_v1';
const THRESHOLD_STORAGE_KEY = 'lic_inventory_default_threshold_v1';

function loadLogs() {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLogs(logs) {
  try {
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 500)));
  } catch {
    /* ignore storage quota errors */
  }
}

function loadDefaultThreshold() {
  try {
    const raw = localStorage.getItem(THRESHOLD_STORAGE_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : 10;
  } catch {
    return 10;
  }
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function InventoryTab() {
  const {
    inventory,
    currentUser,
    createInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    logConsumption,
    pushNotification,
  } = useApp();

  const [subView, setSubView] = useState('master'); // 'master' | 'stocklog' | 'consumptionlog'
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [defaultThreshold, setDefaultThreshold] = useState(loadDefaultThreshold);
  const [logs, setLogs] = useState(loadLogs);

  const [modal, setModal] = useState(null); // null | 'new' | item
  const [stockInItem, setStockInItem] = useState(null); // null | 'pick' | item
  const [consumeItem, setConsumeItem] = useState(null); // null | 'pick' | item
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const appendLog = (entry) => {
    const next = [{ id: `${Date.now()}-${Math.random()}`, ...entry }, ...logs];
    setLogs(next);
    saveLogs(next);
  };

  // Per-item transaction totals derived from logs
  const txSummary = useMemo(() => {
    const map = {};
    logs.forEach((l) => {
      if (!map[l.itemCode]) map[l.itemCode] = { received: 0, returned: 0, consumed: 0 };
      if (l.type === 'Stock Received') map[l.itemCode].received += Number(l.qty) || 0;
      else if (l.type === 'Item Returned') map[l.itemCode].returned += Number(l.qty) || 0;
      else if (l.type === 'Consumption') map[l.itemCode].consumed += Number(l.qty) || 0;
    });
    return map;
  }, [logs]);

  const lowStock = useMemo(
    () =>
      inventory.filter((i) => {
        const limit = Number(i.minLimit) > 0 ? Number(i.minLimit) : defaultThreshold;
        return Number(i.currentQty) < limit;
      }),
    [inventory, defaultThreshold]
  );

  const filtered = useMemo(() => {
    return inventory.filter((i) => {
      if (categoryFilter !== 'All') {
        const sc = (i.scope || 'General').toLowerCase();
        if (sc !== categoryFilter.toLowerCase()) return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (i.itemCode || '').toLowerCase().includes(q) ||
        (i.itemName || '').toLowerCase().includes(q) ||
        (i.scope || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, categoryFilter, search]);

  const stockInLogs = useMemo(
    () => logs.filter((l) => l.type === 'Stock Received' || l.type === 'Item Returned'),
    [logs]
  );

  const consumptionLogs = useMemo(
    () => logs.filter((l) => l.type === 'Consumption'),
    [logs]
  );

  const updateGlobalThreshold = (val) => {
    const num = Math.max(0, Number(val) || 0);
    setDefaultThreshold(num);
    try {
      localStorage.setItem(THRESHOLD_STORAGE_KEY, String(num));
    } catch {
      /* ignore */
    }
  };

  const applyThresholdToAll = async () => {
    if (!confirm(`Set Low-Stock Alert Threshold to ${defaultThreshold} on all ${inventory.length} items?`)) return;
    try {
      await Promise.all(
        inventory.map((item) =>
          updateInventoryItem(item.id, {
            itemCode: item.itemCode,
            itemName: item.itemName,
            scope: item.scope,
            currentQty: item.currentQty,
            minLimit: defaultThreshold,
            unit: item.unit,
          })
        )
      );
      showToast(`Updated alert criteria to < ${defaultThreshold} across all items.`);
    } catch {
      setError('Could not update threshold on all items.');
    }
  };

  const submitItem = async (form) => {
    setError('');
    try {
      if (modal === 'new') {
        await createInventoryItem(form);
        if (Number(form.currentQty) > 0) {
          appendLog({
            type: 'Stock Received',
            itemId: null,
            itemCode: form.itemCode,
            itemName: form.itemName,
            category: form.scope || 'General',
            qty: Number(form.currentQty),
            unit: form.unit,
            date: todayStr(),
            reference: 'Initial Opening Stock',
            person: currentUser?.fullName || 'Store Staff',
          });
        }
        showToast(`${form.itemCode} added to store.`);
      } else {
        await updateInventoryItem(modal.id, form);
        showToast(`${form.itemCode} updated.`);
      }
      setModal(null);
    } catch {
      setError('Could not save the item. Is the item code already used?');
    }
  };

  const handleStockInSubmit = async ({ item, txType, qty, date, reference }) => {
    const addQty = Math.max(1, Number(qty) || 0);
    const nextQty = (Number(item.currentQty) || 0) + addQty;
    await updateInventoryItem(item.id, {
      itemCode: item.itemCode,
      itemName: item.itemName,
      scope: item.scope,
      currentQty: nextQty,
      minLimit: item.minLimit,
      unit: item.unit,
    });
    appendLog({
      type: txType,
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      category: item.scope || 'General',
      qty: addQty,
      unit: item.unit || 'pcs',
      date: date || todayStr(),
      reference: reference || '',
      person: currentUser?.fullName || 'Store Staff',
    });
    showToast(`${txType}: +${addQty} ${item.unit || 'pcs'} added to ${item.itemCode}.`);
  };

  const handleConsumeSubmit = async ({ item, qty, date, reference }) => {
    const usedQty = Math.max(1, Number(qty) || 0);
    const nextQty = Math.max(0, (Number(item.currentQty) || 0) - usedQty);
    const limit = Number(item.minLimit) > 0 ? Number(item.minLimit) : defaultThreshold;

    if (logConsumption) {
      await logConsumption(item.id, usedQty);
    } else {
      await updateInventoryItem(item.id, {
        itemCode: item.itemCode,
        itemName: item.itemName,
        scope: item.scope,
        currentQty: nextQty,
        minLimit: item.minLimit,
        unit: item.unit,
      });
    }

    appendLog({
      type: 'Consumption',
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.itemName,
      category: item.scope || 'General',
      qty: usedQty,
      unit: item.unit || 'pcs',
      date: date || todayStr(),
      reference: reference || '',
      person: currentUser?.fullName || 'Technician',
    });

    if (nextQty < limit) {
      const msg = `${item.itemCode} (${item.itemName}) dropped to ${nextQty} ${item.unit || 'pcs'} (below ${limit}). Reminder sent to OP.helpdesk@lcsc.qa.`;
      if (pushNotification) {
        pushNotification(`Low Stock Alert: ${item.itemCode}`, msg);
      }
      showToast(msg);
    } else {
      showToast(`Consumed ${usedQty} ${item.unit || 'pcs'} of ${item.itemCode}. Balance: ${nextQty}.`);
    }
  };

  // CSV Bulk Import supporting STORE MASTER REPORT columns
  const handleCsvImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        setError('CSV file has no data rows.');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
      const col = (names) => headers.findIndex((h) => names.some((n) => h.includes(n)));

      const idxCode = col(['item number', 'item code', 'code']);
      const idxName = col(['product name', 'item name', 'description']);
      const idxCat = col(['store name', 'category', 'scope']);
      const idxUom = col(['uom', 'unit']);
      const idxBal = col(['closing balance', 'current qty', 'open stock']);
      const idxMin = col(['min', 'limit', 'reorder']);

      let imported = 0;
      for (let r = 1; r < lines.length; r++) {
        const cols = lines[r].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const itemCode = idxCode >= 0 ? cols[idxCode] : `ITEM-${r}`;
        const itemName = idxName >= 0 ? cols[idxName] : '';
        if (!itemCode || !itemName) continue;
        const scope = (idxCat >= 0 && cols[idxCat]) || 'General';
        const unit = (idxUom >= 0 && cols[idxUom]) || 'pcs';
        const currentQty = idxBal >= 0 ? Number(cols[idxBal]) || 0 : 0;
        const minLimit = idxMin >= 0 && cols[idxMin] !== '' ? Number(cols[idxMin]) : defaultThreshold;

        const existing = inventory.find(
          (x) => x.itemCode.toLowerCase() === itemCode.toLowerCase()
        );
        if (existing) {
          await updateInventoryItem(existing.id, {
            itemCode: existing.itemCode,
            itemName,
            scope,
            currentQty,
            minLimit,
            unit,
          });
        } else {
          await createInventoryItem({ itemCode, itemName, scope, currentQty, minLimit, unit });
        }
        imported += 1;
      }
      showToast(`Imported / updated ${imported} store items from CSV.`);
    } catch {
      setError('Could not parse CSV file. Check formatting and try again.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Item Number',
      'Product Name',
      'Store Category',
      'UOM',
      'QTY Received',
      'QTY Returned',
      'QTY Consumption',
      'QTY Closing Balance',
      'Min Alert Limit',
      'Status',
    ];
    const rows = filtered.map((i) => {
      const s = txSummary[i.itemCode] || { received: 0, returned: 0, consumed: 0 };
      const limit = Number(i.minLimit) > 0 ? Number(i.minLimit) : defaultThreshold;
      const status = Number(i.currentQty) < limit ? 'Low Stock - Reorder' : 'In Stock';
      return [
        i.itemCode,
        `"${(i.itemName || '').replace(/"/g, '""')}"`,
        i.scope || 'General',
        i.unit || 'pcs',
        s.received,
        s.returned,
        s.consumed,
        i.currentQty,
        limit,
        status,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LCSC_Store_Master_${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Low Stock Alert Banner to OHD Helpdesk */}
      {lowStock.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-rose-300 text-sm font-semibold">
            <AlertTriangle size={16} /> Low Stock Alert — Reorder Required ({lowStock.length})
          </div>
          <p className="text-xs text-rose-200/85 mt-1">
            {lowStock
              .map(
                (i) =>
                  `${i.itemCode} ${i.itemName} (${i.currentQty} ${i.unit || 'pcs'} left, min ${
                    Number(i.minLimit) > 0 ? i.minLimit : defaultThreshold
                  })`
              )
              .join(' · ')}{' '}
            — automatic reminder dispatched to <strong>OP.helpdesk@lcsc.qa</strong> (cc{' '}
            r.manzur@lcsc.qa, operations@circuitlosail.com)
          </p>
        </div>
      )}

      {/* Top Controls & Threshold Criteria Bar */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Sub-view switcher */}
          <div className="flex gap-1.5 flex-wrap">
            <button
              onClick={() => setSubView('master')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                subView === 'master'
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              Stock Master Balance ({filtered.length})
            </button>
            <button
              onClick={() => setSubView('stocklog')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                subView === 'stocklog'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              Stock Log — Received &amp; Returned ({stockInLogs.length})
            </button>
            <button
              onClick={() => setSubView('consumptionlog')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                subView === 'consumptionlog'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              Consumption Log ({consumptionLogs.length})
            </button>
          </div>

          {/* Global Low-Stock Criteria Control */}
          <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
            <SlidersHorizontal size={13} className="text-sky-400 shrink-0" />
            <span className="text-slate-400">OHD Alert Below:</span>
            <input
              type="number"
              min="0"
              value={defaultThreshold}
              onChange={(e) => updateGlobalThreshold(e.target.value)}
              className="w-14 rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-center text-slate-100 font-semibold"
              title="Default minimum stock level before alerting OP.helpdesk@lcsc.qa"
            />
            <button
              type="button"
              onClick={applyThresholdToAll}
              className="text-[11px] text-sky-400 hover:text-sky-300 underline"
              title="Apply this limit to all existing items"
            >
              Apply All
            </button>
          </div>
        </div>

        {/* Category filter pills + Action Buttons */}
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-800/70">
          <div className="flex items-center gap-1 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  categoryFilter === cat
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code / item…"
              className="rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 w-44"
            />
            <Button
              variant="success"
              size="sm"
              onClick={() => setStockInItem('pick')}
              disabled={inventory.length === 0}
            >
              <ArrowUpCircle size={14} /> Stock In / Return
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConsumeItem('pick')}
              disabled={inventory.length === 0}
            >
              <ArrowDownCircle size={14} /> Log Consumption
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModal('new')}>
              <Plus size={14} /> Add Item
            </Button>
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition">
              <Upload size={13} /> Import CSV
              <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
            </label>
            <Button variant="ghost" size="sm" onClick={handleExportCsv} disabled={filtered.length === 0}>
              <Download size={13} /> Export
            </Button>
          </div>
        </div>
      </div>

      {/* VIEW 1: STOCK MASTER BALANCE */}
      {subView === 'master' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Package}
                title="No store items in this category"
                subtitle="Add items with item code, category (Civil, Electrical, Plumbing, HVAC), and alert limit, or import your Store Master CSV."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[1050px]">
                <thead className="bg-slate-900/95 text-slate-400">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Product Name</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 font-medium">UOM</th>
                    <th className="px-3 py-2.5 font-medium text-center">Received</th>
                    <th className="px-3 py-2.5 font-medium text-center">Returned</th>
                    <th className="px-3 py-2.5 font-medium text-center">Consumed</th>
                    <th className="px-3 py-2.5 font-medium text-center">Closing Balance</th>
                    <th className="px-3 py-2.5 font-medium text-center">Alert Below</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 text-right font-medium">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filtered.map((i) => {
                    const limit = Number(i.minLimit) > 0 ? Number(i.minLimit) : defaultThreshold;
                    const low = Number(i.currentQty) < limit;
                    const s = txSummary[i.itemCode] || { received: 0, returned: 0, consumed: 0 };
                    return (
                      <tr key={i.id} className={`hover:bg-slate-800/30 ${low ? 'bg-rose-500/5' : ''}`}>
                        <td className="px-3 py-2 font-mono text-sky-300 whitespace-nowrap">{i.itemCode}</td>
                        <td className="px-3 py-2 text-slate-200 font-medium">{i.itemName}</td>
                        <td className="px-3 py-2 text-slate-300">{i.scope || 'General'}</td>
                        <td className="px-3 py-2 text-slate-400 uppercase">{i.unit || 'pcs'}</td>
                        <td className="px-3 py-2 text-center text-emerald-300">{s.received}</td>
                        <td className="px-3 py-2 text-center text-sky-300">{s.returned}</td>
                        <td className="px-3 py-2 text-center text-amber-300">{s.consumed}</td>
                        <td className="px-3 py-2 text-center font-bold text-sm text-slate-100">
                          {i.currentQty}
                        </td>
                        <td className="px-3 py-2 text-center text-slate-400">{limit}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {low ? (
                            <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/40">
                              Low Stock — Reorder
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/40">
                              In Stock
                            </Badge>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setStockInItem(i)}
                              className="px-2 py-1 rounded text-[11px] text-emerald-300 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                              title="Add received stock or return unused item"
                            >
                              <ArrowUpCircle size={12} /> In/Return
                            </button>
                            <button
                              onClick={() => setConsumeItem(i)}
                              className="px-2 py-1 rounded text-[11px] text-amber-300 hover:bg-amber-500/10 inline-flex items-center gap-1"
                              title="Log consumed quantity"
                            >
                              <ArrowDownCircle size={12} /> Consume
                            </button>
                            <button
                              onClick={() => setModal(i)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-sky-300 hover:bg-sky-500/10"
                              title="Edit item or alert limit"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete ${i.itemCode} ${i.itemName}?`)) deleteInventoryItem(i.id);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Delete"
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

      {/* VIEW 2: STOCK LOG (RECEIVED & RETURNED) */}
      {subView === 'stocklog' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {stockInLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowUpCircle}
                title="No Stock-In or Return entries yet"
                subtitle="Click '+ Stock In / Return' to record newly received store items or items returned from site."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[820px]">
                <thead className="bg-slate-900/95 text-slate-400">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Entry Type</th>
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Product Name</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 font-medium text-center">Qty Added</th>
                    <th className="px-3 py-2.5 font-medium">Reference / Ticket</th>
                    <th className="px-3 py-2.5 font-medium">Logged By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {stockInLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-800/30">
                      <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{l.date}</td>
                      <td className="px-3 py-2">
                        <Badge
                          className={
                            l.type === 'Item Returned'
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          }
                        >
                          {l.type}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-sky-300">{l.itemCode}</td>
                      <td className="px-3 py-2 text-slate-200">{l.itemName}</td>
                      <td className="px-3 py-2 text-slate-400">{l.category}</td>
                      <td className="px-3 py-2 text-center font-semibold text-emerald-300">
                        +{l.qty} {l.unit}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{l.reference || '—'}</td>
                      <td className="px-3 py-2 text-slate-300">{l.person}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: CONSUMPTION LOG */}
      {subView === 'consumptionlog' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
          {consumptionLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ArrowDownCircle}
                title="No consumption entries yet"
                subtitle="Click 'Log Consumption' on any item to record issued quantity and automatically deduct stock."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[820px]">
                <thead className="bg-slate-900/95 text-slate-400">
                  <tr className="text-left">
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Item Number</th>
                    <th className="px-3 py-2.5 font-medium">Consumed Item</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 font-medium text-center">Qty Consumed</th>
                    <th className="px-3 py-2.5 font-medium">Ticket / Location</th>
                    <th className="px-3 py-2.5 font-medium">Consumed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {consumptionLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-800/30">
                      <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{l.date}</td>
                      <td className="px-3 py-2 font-mono text-sky-300">{l.itemCode}</td>
                      <td className="px-3 py-2 text-slate-200">{l.itemName}</td>
                      <td className="px-3 py-2 text-slate-400">{l.category}</td>
                      <td className="px-3 py-2 text-center font-semibold text-amber-300">
                        -{l.qty} {l.unit}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{l.reference || '—'}</td>
                      <td className="px-3 py-2 text-slate-300">{l.person}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {modal && (
        <ItemModal
          open
          initial={modal === 'new' ? null : modal}
          defaultThreshold={defaultThreshold}
          onClose={() => setModal(null)}
          onSubmit={submitItem}
          error={error}
        />
      )}

      {stockInItem && (
        <StockInModal
          items={inventory}
          initialItem={stockInItem === 'pick' ? inventory[0] : stockInItem}
          onClose={() => setStockInItem(null)}
          onSubmit={handleStockInSubmit}
        />
      )}

      {consumeItem && (
        <ConsumeModal
          items={inventory}
          initialItem={consumeItem === 'pick' ? inventory[0] : consumeItem}
          defaultThreshold={defaultThreshold}
          onClose={() => setConsumeItem(null)}
          onSubmit={handleConsumeSubmit}
        />
      )}
    </div>
  );
}

function ItemModal({ open, initial, defaultThreshold, onClose, onSubmit, error }) {
  const [form, setForm] = useState(
    initial
      ? {
          itemCode: initial.itemCode,
          itemName: initial.itemName,
          scope: initial.scope || 'Civil',
          currentQty: initial.currentQty,
          minLimit: initial.minLimit ?? defaultThreshold,
          unit: initial.unit || 'pcs',
        }
      : {
          itemCode: '',
          itemName: '',
          scope: 'Civil',
          currentQty: 0,
          minLimit: defaultThreshold,
          unit: 'pcs',
        }
  );
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.itemCode.trim() && form.itemName.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Store Item' : 'Add Store Item'}
      maxWidth="max-w-md"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            onSubmit({
              ...form,
              currentQty: Number(form.currentQty) || 0,
              minLimit: Number(form.minLimit) || 0,
            });
          }
        }}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Item Number" required>
            <Input
              value={form.itemCode}
              onChange={(e) => set('itemCode', e.target.value)}
              placeholder="e.g. CIVL-000001"
              disabled={!!initial}
            />
          </Field>
          <Field label="Store Category" required>
            <Select value={form.scope} onChange={(e) => set('scope', e.target.value)}>
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Product Name" required>
          <Input
            value={form.itemName}
            onChange={(e) => set('itemName', e.target.value)}
            placeholder="e.g. Galvanized Steel Pipe 2 inch"
          />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="UOM">
            <Select value={form.unit} onChange={(e) => set('unit', e.target.value)}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>
          <Field label="Current Qty" required>
            <Input
              type="number"
              min="0"
              value={form.currentQty}
              onChange={(e) => set('currentQty', e.target.value)}
            />
          </Field>
          <Field label="Alert Below" hint="Default 10" required>
            <Input
              type="number"
              min="0"
              value={form.minLimit}
              onChange={(e) => set('minLimit', e.target.value)}
            />
          </Field>
        </div>
        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={!valid} className="flex-1">
            <Plus size={15} /> {initial ? 'Save' : 'Add Item'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StockInModal({ items, initialItem, onClose, onSubmit }) {
  const [selectedId, setSelectedId] = useState(initialItem?.id || '');
  const [txType, setTxType] = useState('Stock Received');
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(todayStr());
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  const item = items.find((i) => String(i.id) === String(selectedId)) || initialItem;
  if (!item) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ item, txType, qty, date, reference });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Stock In / Return Item to Store"
      subtitle="Increases closing store balance automatically"
      maxWidth="max-w-md"
    >
      <form onSubmit={submit} className="space-y-3">
        <Field label="Transaction Type" required>
          <Select value={txType} onChange={(e) => setTxType(e.target.value)}>
            <option value="Stock Received">Stock Received (New Purchase)</option>
            <option value="Item Returned">Item Returned to Store</option>
          </Select>
        </Field>
        <Field label="Select Store Item" required>
          <Select value={item.id} onChange={(e) => setSelectedId(e.target.value)}>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.itemCode} — {i.itemName} (Bal: {i.currentQty} {i.unit})
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity" required>
            <Input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
          </Field>
          <Field label="Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Reference / PO / Returned From Ticket">
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. PO-2026-114 or Unused from LIC-1004"
          />
        </Field>
        <p className="text-xs text-slate-400">
          New Closing Balance:{' '}
          <span className="text-emerald-300 font-semibold">
            {(Number(item.currentQty) || 0) + (Number(qty) || 0)} {item.unit || 'pcs'}
          </span>
        </p>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" variant="success" disabled={saving} className="flex-1">
            <ArrowUpCircle size={15} /> {saving ? 'Saving…' : 'Record Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ConsumeModal({ items, initialItem, defaultThreshold, onClose, onSubmit }) {
  const [selectedId, setSelectedId] = useState(initialItem?.id || '');
  const [qty, setQty] = useState(1);
  const [date, setDate] = useState(todayStr());
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  const item = items.find((i) => String(i.id) === String(selectedId)) || initialItem;
  if (!item) return null;

  const limit = Number(item.minLimit) > 0 ? Number(item.minLimit) : defaultThreshold;
  const remaining = Math.max(0, (Number(item.currentQty) || 0) - (Number(qty) || 0));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ item, qty, date, reference });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Log Store Consumption"
      subtitle="Automatically deducts quantity from closing balance"
      maxWidth="max-w-md"
    >
      <form onSubmit={submit} className="space-y-3">
        <Field label="Select Consumed Item" required>
          <Select value={item.id} onChange={(e) => setSelectedId(e.target.value)}>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.itemCode} — {i.itemName} (Bal: {i.currentQty} {i.unit})
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity Consumed" required>
            <Input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
          </Field>
          <Field label="Consumption Date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Ticket ID / Building / Work Area">
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. LIC-1007 · Paddock Pit Box 4"
          />
        </Field>
        <p className="text-xs text-slate-400">
          Remaining Closing Balance:{' '}
          <span className="text-slate-100 font-semibold">
            {remaining} {item.unit || 'pcs'}
          </span>
          {remaining < limit && (
            <span className="text-rose-300">
              {' '}
              — below {limit}, triggers reminder to OP.helpdesk@lcsc.qa
            </span>
          )}
        </p>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving} className="flex-1">
            <ArrowDownCircle size={15} /> {saving ? 'Saving…' : 'Log Consumption'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
