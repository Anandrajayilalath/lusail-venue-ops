import { useState } from 'react';
import { Plus, Trash2, Upload, Package, Search } from 'lucide-react';
import { Modal, Field, Input, Select, Button, Badge, EmptyState } from '@/components/ui/Primitives';
import { PPM_CRITICALITIES } from '@/services/ppmService';
import { SAMPLE_PPM_ASSETS } from '@/data/ppmSampleAssets';
import { priorityClasses } from '@/utils/format';

const emptyAsset = {
  building: '',
  floor: 'N/A (External / Single Level)',
  location: '',
  locationNo: '',
  room: '',
  scope: '',
  item: '',
  criticality: 'Medium',
  owner: '',
  specNotes: '',
};

export function PpmAssetRegister({ assets, onCreate, onDelete, onImportSamples }) {
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyAsset);
  const [search, setSearch] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const filtered = assets.filter((a) => {
    const q = search.toLowerCase();
    return (
      !q ||
      [a.building, a.location, a.locationNo, a.room, a.item, a.owner, a.scope]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus size={14} /> Add Asset
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onImportSamples}
          disabled={assets.length > 0}
          title={assets.length > 0 ? 'Sample assets can only be loaded into an empty register' : 'Pre-load sample Lusail assets'}
        >
          <Upload size={14} /> Load Sample Assets
        </Button>
        <div className="relative ml-auto min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assets…"
            className="pl-8 text-xs py-1.5"
          />
        </div>
        <span className="text-xs text-slate-500">{assets.length} assets</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title={assets.length === 0 ? 'Asset register is empty' : 'No matching assets'}
          subtitle={
            assets.length === 0
              ? 'Add your facility assets, or load the sample Lusail set to get started.'
              : 'Try a different search.'
          }
          action={
            assets.length === 0 ? (
              <div className="flex gap-2">
                <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
                  <Plus size={14} /> Add Asset
                </Button>
                <Button variant="secondary" size="sm" onClick={onImportSamples}>
                  <Upload size={14} /> Load Sample Assets
                </Button>
              </div>
            ) : null
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-xs min-w-[1100px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">SL No.</th>
                <th className="px-3 py-2 font-medium">Building</th>
                <th className="px-3 py-2 font-medium">Floor</th>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">No./Letter</th>
                <th className="px-3 py-2 font-medium">Room / Area</th>
                <th className="px-3 py-2 font-medium">Scope</th>
                <th className="px-3 py-2 font-medium">Item / Machinery</th>
                <th className="px-3 py-2 font-medium">Criticality</th>
                <th className="px-3 py-2 font-medium">Owner / Contractor</th>
                <th className="px-3 py-2 font-medium">Specification / Notes</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-500">{a.id}</td>
                  <td className="px-3 py-2 text-slate-200">{a.building}</td>
                  <td className="px-3 py-2 text-slate-400">{a.floor}</td>
                  <td className="px-3 py-2 text-slate-300">{a.location}</td>
                  <td className="px-3 py-2 text-slate-400">{a.locationNo}</td>
                  <td className="px-3 py-2 text-slate-400">{a.room}</td>
                  <td className="px-3 py-2 text-slate-400">{a.scope}</td>
                  <td className="px-3 py-2 text-slate-200">{a.item}</td>
                  <td className="px-3 py-2">
                    <Badge className={priorityClasses(a.criticality)}>{a.criticality}</Badge>
                  </td>
                  <td className="px-3 py-2 text-slate-300">{a.owner}</td>
                  <td className="px-3 py-2 text-slate-400 max-w-[180px] truncate" title={a.specNotes}>
                    {a.specNotes}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => {
                        if (confirm(`Delete asset "${a.item}"?`)) onDelete(a.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Delete asset"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Add Asset"
        subtitle="New asset register entry — feeds PPM dropdowns & schedule"
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Building / Area" required>
              <Input value={form.building} onChange={(e) => set('building', e.target.value)} />
            </Field>
            <Field label="Floor / Level">
              <Input value={form.floor} onChange={(e) => set('floor', e.target.value)} />
            </Field>
            <Field label="Location" required>
              <Input value={form.location} onChange={(e) => set('location', e.target.value)} />
            </Field>
            <Field label="Location No. / Letter">
              <Input value={form.locationNo} onChange={(e) => set('locationNo', e.target.value)} />
            </Field>
            <Field label="Room / Area">
              <Input value={form.room} onChange={(e) => set('room', e.target.value)} />
            </Field>
            <Field label="Scope">
              <Input value={form.scope} onChange={(e) => set('scope', e.target.value)} />
            </Field>
            <Field label="Item / Machinery" required>
              <Input value={form.item} onChange={(e) => set('item', e.target.value)} placeholder="e.g. Air-Cooled Chiller-01" />
            </Field>
            <Field label="Criticality">
              <Select value={form.criticality} onChange={(e) => set('criticality', e.target.value)}>
                {PPM_CRITICALITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Owner / Contractor">
              <Input value={form.owner} onChange={(e) => set('owner', e.target.value)} placeholder="e.g. Carrier Commercial" />
            </Field>
            <Field label="Specification / Notes">
              <Input value={form.specNotes} onChange={(e) => set('specNotes', e.target.value)} />
            </Field>
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="ghost" onClick={() => setCreating(false)} className="flex-1">
              Cancel
            </Button>
            <Button
              onClick={() => {
                onCreate(form);
                setCreating(false);
                setForm(emptyAsset);
              }}
              disabled={!form.building || !form.location || !form.item.trim()}
              className="flex-1"
            >
              <Plus size={15} /> Add Asset
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
