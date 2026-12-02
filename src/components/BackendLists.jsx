import { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  ListChecks,
  Link2,
  Eye,
  EyeOff,
  Save,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MASTER_LIST_LABELS } from '@/data/masterLists';
import { MODULE_KEYS, MODULE_LABELS } from '@/services/adminService';
import { Input, Button, EmptyState } from '@/components/ui/Primitives';
import { StaffUserAccounts } from '@/components/StaffUserAccounts';

const LIST_KEYS = Object.keys(MASTER_LIST_LABELS);

export function BackendLists() {
  const { lists, moduleVisibility, updateModuleVisibility, buildingLocations, updateBuildingLocations } =
    useApp();
  const [activeKey, setActiveKey] = useState(LIST_KEYS[0]);
  const [section, setSection] = useState('lists'); // 'lists' | 'accounts' | 'visibility' | 'mappings'

  return (
    <div className="space-y-4">
      {/* section switcher */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'lists', label: 'Master Lists' },
          { id: 'accounts', label: 'Staff User Accounts' },
          { id: 'visibility', label: 'Module & Page Visibility' },
          { id: 'mappings', label: 'Building → Location Mapping' },
        ].map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
              section === s.id
                ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === 'accounts' && <StaffUserAccounts />}
      {section === 'visibility' && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2">
          <h3 className="text-sm font-semibold text-slate-100">Module &amp; Page Visibility</h3>
          <p className="text-xs text-slate-400">
            Hidden pages disappear from the navigation bar for all users. Admins can
            re-enable them here anytime.
          </p>
          {MODULE_KEYS.map((key) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2"
            >
              <span className="text-xs text-slate-200">{MODULE_LABELS[key]}</span>
              <button
                onClick={() => updateModuleVisibility({ [key]: moduleVisibility[key] === false })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                  moduleVisibility[key] === false
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                }`}
              >
                {moduleVisibility[key] === false ? <EyeOff size={12} /> : <Eye size={12} />}
                {moduleVisibility[key] === false ? 'Hidden' : 'Shown'}
              </button>
            </div>
          ))}
        </div>
      )}
      {section === 'mappings' && (
        <BuildingLocationMappings
          lists={lists}
          mappings={buildingLocations}
          onChange={updateBuildingLocations}
        />
      )}
      {section === 'lists' && (
        <>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-2 text-slate-300 text-xs font-medium mb-2.5">
              <ListChecks size={14} /> Select a list to manage
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LIST_KEYS.map((k) => (
                <button
                  key={k}
                  onClick={() => setActiveKey(k)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                    activeKey === k
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                      : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {MASTER_LIST_LABELS[k]}
                  <span className="ml-1.5 text-[10px] text-slate-500">
                    {lists[k].length}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <ListEditor listKey={activeKey} />
        </>
      )}
    </div>
  );
}

function BuildingLocationMappings({ lists, mappings, onChange }) {
  const [building, setBuilding] = useState('');
  const [locations, setLocations] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const pickBuilding = (b) => {
    setBuilding(b);
    setLocations(mappings[b] || []);
    setDirty(false);
  };

  const toggleLocation = (loc) => {
    setLocations((cur) =>
      cur.includes(loc) ? cur.filter((l) => l !== loc) : [...cur, loc]
    );
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    await onChange({ [building]: locations });
    setSaving(false);
    setDirty(false);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Link2 size={16} className="text-sky-400" /> Building → Location Mapping
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Choose which Locations are valid for each Building. Staff registering an
          issue or event task will only see the mapped locations (plus
          &ldquo;Other&rdquo;). Pre-configured Lusail mappings are applied by default
          and stay editable.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {lists.buildings.map((b) => {
          const mapped = mappings[b];
          return (
            <button
              key={b}
              onClick={() => pickBuilding(b)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                building === b
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                  : mapped
                    ? 'bg-emerald-500/10 text-emerald-300/80 border-emerald-500/30 hover:text-emerald-200'
                    : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {b}
              {mapped && <span className="ml-1.5 text-[10px]">({mapped.length})</span>}
            </button>
          );
        })}
      </div>

      {building && (
        <>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {lists.locations.map((loc) => {
              const on = locations.includes(loc);
              return (
                <button
                  key={loc}
                  onClick={() => toggleLocation(loc)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium border transition ${
                    on
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                      : 'bg-slate-800/50 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {on ? '✓ ' : '+ '}
                  {loc}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={save} disabled={!dirty || saving}>
              <Save size={14} /> {saving ? 'Saving…' : `Save mapping for ${building}`}
            </Button>
            {dirty && <span className="text-[11px] text-amber-300">Unsaved changes</span>}
          </div>
        </>
      )}
    </div>
  );
}

function ListEditor({ listKey }) {
  const { lists, addMasterItem, updateMasterItem, deleteMasterItem } = useApp();
  const items = lists[listKey];
  const [newVal, setNewVal] = useState('');
  const [editing, setEditing] = useState(null); // {old, value}
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const filtered = items.filter((i) =>
    i.toLowerCase().includes(search.toLowerCase())
  );

  const add = async (e) => {
    e?.preventDefault();
    const trimmed = newVal.trim();
    if (!trimmed) return;
    if (items.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" already exists in this list.`);
      return;
    }
    await addMasterItem(listKey, trimmed);
    setNewVal('');
    setError('');
  };

  const saveEdit = async () => {
    if (!editing) return;
    const trimmed = editing.value.trim();
    if (!trimmed) return;
    if (
      trimmed.toLowerCase() !== editing.old.toLowerCase() &&
      items.some((i) => i.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError(`"${trimmed}" already exists.`);
      return;
    }
    await updateMasterItem(listKey, editing.old, trimmed);
    setEditing(null);
    setError('');
  };

  const remove = async (val) => {
    if (
      confirm(
        `Remove "${val}" from ${MASTER_LIST_LABELS[listKey]}? Existing tickets keep their value.`
      )
    ) {
      await deleteMasterItem(listKey, val);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-100">
          {MASTER_LIST_LABELS[listKey]}
        </h3>
        <span className="text-xs text-slate-500">{items.length} items</span>
      </div>

      <div className="p-3 space-y-3">
        <form onSubmit={add} className="flex gap-2">
          <Input
            value={newVal}
            onChange={(e) => {
              setNewVal(e.target.value);
              setError('');
            }}
            placeholder={`Add new ${MASTER_LIST_LABELS[listKey].toLowerCase()}…`}
          />
          <Button type="submit" disabled={!newVal.trim()}>
            <Plus size={15} /> Add
          </Button>
        </form>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="relative">
          <Search
            size={15}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter items…"
            className="pl-8 text-sm"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching items"
            subtitle="Try a different search or add a new item."
          />
        ) : (
          <ul className="divide-y divide-slate-800/70 rounded-lg border border-slate-800">
            {filtered.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-200"
              >
                {editing?.old === item ? (
                  <Input
                    value={editing.value}
                    onChange={(e) =>
                      setEditing({ old: item, value: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEdit();
                      if (e.key === 'Escape') setEditing(null);
                    }}
                    className="flex-1 text-sm py-1"
                    autoFocus
                  />
                ) : (
                  <span className="flex-1">{item}</span>
                )}

                {editing?.old === item ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={saveEdit}
                      className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                    >
                      <Check size={15} />
                    </button>
                    <button
                      onClick={() => {
                        setEditing(null);
                        setError('');
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditing({ old: item, value: item });
                        setError('');
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-sky-500/10"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => remove(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
