import { useMemo, useState } from 'react';
import { Package, Plus, Trash2, AlertTriangle, ArrowDownCircle, Pencil } from 'lucide-react';
import { Modal, Field, Input, Select, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { useApp } from '@/context/AppContext';

const emptyForm = { itemCode: '', itemName: '', scope: '', currentQty: 0, minLimit: 0, unit: 'pcs' };

export function InventoryTab() {
  const { inventory, createInventoryItem, updateInventoryItem, deleteInventoryItem } = useApp();
  const [modal, setModal] = useState(null); // null | 'new' | item
  const [consumeItem, setConsumeItem] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const lowStock = inventory.filter((i) => i.currentQty <= i.minLimit);

  const filtered = inventory.filter((i) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      i.itemCode.toLowerCase().includes(q) ||
      i.itemName.toLowerCase().includes(q) ||
      i.scope.toLowerCase().includes(q)
    );
  });

  const submit = async (form) => {
    setError('');
    try {
      if (modal === 'new') await createInventoryItem(form);
      else await updateInventoryItem(modal.id, form);
      setModal(null);
    } catch {
      setError('Could not save the item. Is the item code already used?');
    }
  };

  return (
    <div className="space-y-4">
      {lowStock.length > 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3">
          <div className="flex items-center gap-2 text-rose-300 text-sm font-semibold">
            <AlertTriangle size={16} /> Low Stock — Purchase Required ({lowStock.length})
          </div>
          <p className="text-xs text-rose-200/80 mt-1">
            {lowStock.map((i) => `${i.itemCode} ${i.itemName}`).join(' · ')} — purchase-request
            email queued to r.manzur@lcsc.qa, OP.helpdesk@lcsc.qa, operations@circuitlosail.com
          </p>
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Package size={16} className="text-sky-400" /> Inventory &amp; Stock Consumption
          </h3>
          <div className="flex items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item code / name…"
              className="rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 w-48"
            />
            <Button variant="primary" size="sm" onClick={() => setModal('new')}>
              <Plus size={14} /> Add Item
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Package}
              title="No inventory items yet"
              subtitle="Add items with item code, min limit and unit to start tracking stock consumption."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[820px]">
              <thead className="bg-slate-900/90 text-slate-400">
                <tr className="text-left">
                  <th className="px-3 py-2 font-medium">Item Code</th>
                  <th className="px-3 py-2 font-medium">Item Name</th>
                  <th className="px-3 py-2 font-medium">Scope / Category</th>
                  <th className="px-3 py-2 font-medium text-center">Current Qty</th>
                  <th className="px-3 py-2 font-medium text-center">Min Limit</th>
                  <th className="px-3 py-2 font-medium">Unit</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((i) => {
                  const low = i.currentQty <= i.minLimit;
                  return (
                    <tr key={i.id} className={`hover:bg-slate-800/30 ${low ? 'bg-rose-500/5' : ''}`}>
                      <td className="px-3 py-2 font-mono text-sky-300">{i.itemCode}</td>
                      <td className="px-3 py-2 text-slate-200">{i.itemName}</td>
                      <td className="px-3 py-2 text-slate-400">{i.scope || '—'}</td>
                      <td className="px-3 py-2 text-center font-semibold text-slate-100">{i.currentQty}</td>
                      <td className="px-3 py-2 text-center text-slate-400">{i.minLimit}</td>
                      <td className="px-3 py-2 text-slate-400">{i.unit || '—'}</td>
                      <td className="px-3 py-2">
                        {low ? (
                          <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/40">
                            Low Stock — Purchase Required
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/40">
                            In Stock
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setConsumeItem(i)}
                            className="px-2 py-1 rounded text-[11px] text-amber-300 hover:bg-amber-500/10 inline-flex items-center gap-1"
                            title="Log stock consumption"
                          >
                            <ArrowDownCircle size={12} /> Log Consumption
                          </button>
                          <button
                            onClick={() => setModal(i)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-sky-300 hover:bg-sky-500/10"
                            title="Edit"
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

      {modal && (
        <ItemModal
          open
          initial={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSubmit={submit}
          error={error}
        />
      )}
      {consumeItem && (
        <ConsumeModal
          item={consumeItem}
          onClose={() => setConsumeItem(null)}
        />
      )}
    </div>
  );
}

function ItemModal({ open, initial, onClose, onSubmit, error }) {
  const [form, setForm] = useState(
    initial
      ? {
          itemCode: initial.itemCode,
          itemName: initial.itemName,
          scope: initial.scope,
          currentQty: initial.currentQty,
          minLimit: initial.minLimit,
          unit: initial.unit || 'pcs',
        }
      : { ...emptyForm }
  );
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.itemCode.trim() && form.itemName.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Inventory Item' : 'Add Inventory Item'}
      maxWidth="max-w-md"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onSubmit({ ...form, currentQty: Number(form.currentQty) || 0, minLimit: Number(form.minLimit) || 0 });
        }}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Item Code" required>
            <Input
              value={form.itemCode}
              onChange={(e) => set('itemCode', e.target.value)}
              placeholder="e.g. FLT-001"
              disabled={!!initial}
            />
          </Field>
          <Field label="Unit">
            <Select value={form.unit} onChange={(e) => set('unit', e.target.value)}>
              {['pcs', 'boxes', 'litres', 'metres', 'kg', 'rolls', 'sets'].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Item Name" required>
          <Input value={form.itemName} onChange={(e) => set('itemName', e.target.value)} />
        </Field>
        <Field label="Scope / Category">
          <Input value={form.scope} onChange={(e) => set('scope', e.target.value)} placeholder="e.g. HVAC, Plumbing" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current Qty" required>
            <Input type="number" min="0" value={form.currentQty} onChange={(e) => set('currentQty', e.target.value)} />
          </Field>
          <Field label="Min Limit" hint="Low-stock alert at or below this" required>
            <Input type="number" min="0" value={form.minLimit} onChange={(e) => set('minLimit', e.target.value)} />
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

function ConsumeModal({ item, onClose }) {
  const { logConsumption } = useApp();
  const [qty, setQty] = useState(1);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await logConsumption(item.id, Number(qty) || 0);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Log Consumption — ${item.itemCode}`}
      subtitle={`${item.itemName} · current stock ${item.currentQty} ${item.unit || ''} · min ${item.minLimit}`}
      maxWidth="max-w-sm"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Quantity Consumed" required>
          <Input
            type="number"
            min="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            autoFocus
          />
        </Field>
        <p className="text-xs text-slate-400">
          Remaining after consumption:{' '}
          <span className="text-slate-200 font-medium">
            {Math.max(0, item.currentQty - (Number(qty) || 0))} {item.unit || ''}
          </span>
          {item.currentQty - (Number(qty) || 0) <= item.minLimit && (
            <span className="text-rose-300"> — triggers Low Stock purchase alert</span>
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
