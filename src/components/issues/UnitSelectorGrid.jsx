import { useMemo, useState } from 'react';
import { LayoutGrid, Keyboard } from 'lucide-react';
import { getUnitGrid, TOILET_TYPES } from '@/data/unitGrids';

function hasOpenIssue(issues, unitNumber) {
  const target = String(unitNumber || '').trim().toLowerCase();
  if (!target) return false;
  return issues.some(
    (i) =>
      (i.status === 'Open' || i.status === 'In Progress' || i.status === 'Ongoing') &&
      String(i.unitNumber || '').trim().toLowerCase() === target
  );
}

function UnitCell({ label, selected, flagged, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-lg border text-xs font-medium py-2 transition active:scale-95 ${
        selected
          ? 'bg-sky-500 text-white border-sky-400 shadow-lg shadow-sky-500/25'
          : flagged
            ? 'bg-rose-500/15 text-rose-200 border-rose-500/40 hover:bg-rose-500/25'
            : 'bg-slate-800/70 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-slate-100'
      }`}
    >
      {label}
      {flagged && !selected && (
        <span
          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400"
          title="Existing open or ongoing issue on this unit"
        />
      )}
    </button>
  );
}

function ToiletGrid({ count, issues, selected, onSelect }) {
  const [type, setType] = useState('');
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5">
        {TOILET_TYPES.map((t) => (
          <UnitCell
            key={t}
            label={t}
            selected={type === t}
            onClick={() => setType(type === t ? '' : t)}
          />
        ))}
      </div>
      <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
          const num = String(n).padStart(2, '0');
          return (
            <UnitCell
              key={n}
              label={num}
              selected={selected === num}
              flagged={hasOpenIssue(issues, num)}
              onClick={() => onSelect(num)}
            />
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500">
        Pick a type above (Male, Female, Accessible, Marshal) — it is applied in
        the Sub-Location / Room field.
      </p>
    </div>
  );
}

export function UnitSelectorGrid({
  location,
  workshopItems,
  issues,
  value,
  onSelect,
  onTextFallback,
}) {
  const grid = useMemo(
    () => getUnitGrid(location, workshopItems),
    [location, workshopItems]
  );
  const [showText, setShowText] = useState(false);

  if (!grid) {
    // Locations without a predefined grid: optional free-text unit input.
    if (!location) return null;
    return (
      <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 sm:col-span-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-2">
          <Keyboard size={13} className="text-sky-400" />
          Unit Number / Letter (optional)
        </div>
        <input
          value={value || ''}
          onChange={(e) => onTextFallback?.(e.target.value)}
          placeholder="e.g. G1, A, 12 — leave empty if not applicable"
          className="w-full rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500 transition"
        />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 sm:col-span-2">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <LayoutGrid size={13} className="text-sky-400" />
          Unit Number / Letter
        </div>
        <button
          type="button"
          onClick={() => setShowText((s) => !s)}
          className="text-[11px] text-slate-400 hover:text-sky-300 inline-flex items-center gap-1 transition"
        >
          <Keyboard size={11} />
          {showText ? 'Use grid' : 'Type manually'}
        </button>
      </div>

      {showText ? (
        <input
          value={value || ''}
          onChange={(e) => onTextFallback?.(e.target.value)}
          placeholder="e.g. 12, A"
          className="w-full rounded-lg bg-slate-800/70 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/60 focus:border-sky-500 transition"
        />
      ) : grid.kind === 'toilet' ? (
        <ToiletGrid
          count={grid.count}
          issues={issues}
          selected={value}
          onSelect={onSelect}
        />
      ) : (
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}
        >
          {grid.units.map((u) => (
            <UnitCell
              key={u.value}
              label={u.label}
              selected={value === u.value}
              flagged={hasOpenIssue(issues, u.value)}
              onClick={() => onSelect(u.value)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
