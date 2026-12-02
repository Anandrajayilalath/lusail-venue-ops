import { RotateCcw, Maximize2, Layers } from 'lucide-react';
import { Select, Input, Button } from '@/components/ui/Primitives';

const selectClass = 'text-xs py-1.5';

function unique(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function Toggle({ label, on, onClick, dot }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border transition whitespace-nowrap ${
        on
          ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
          : 'bg-slate-800/50 text-slate-400 border-slate-700 hover:text-slate-200'
      }`}
    >
      {dot && (
        <span
          className={`w-2 h-2 rounded-sm shrink-0 ${dot}`}
          style={dot === 'diamond' ? { transform: 'rotate(45deg)', borderRadius: 2 } : undefined}
        />
      )}
      {label}
    </button>
  );
}

export function MapFilters({
  issues,
  zones,
  values,
  onChange,
  layers,
  onLayers,
}) {
  const buildings = unique([
    ...issues.map((issue) => issue.building),
    ...zones.map((zone) => zone.name),
  ]);
  const locations = unique(issues.map((issue) => issue.location));
  const set = (key, value) => onChange({ ...values, [key]: value });

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2">
      {/* layer toggles */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <Layers size={13} className="text-slate-500 shrink-0" />
        <Toggle
          label="Observations / Issues"
          on={layers.issues}
          onClick={() => onLayers({ ...layers, issues: !layers.issues })}
        />
        {layers.issues && (
          <Toggle
            label="Essential Only"
            on={layers.essentialOnly}
            onClick={() => onLayers({ ...layers, essentialOnly: !layers.essentialOnly })}
            dot="bg-rose-400"
          />
        )}
        <Toggle
          label="Upcoming PPM Inspections"
          on={layers.ppm}
          onClick={() => onLayers({ ...layers, ppm: !layers.ppm })}
          dot="bg-sky-400"
        />
        <Toggle
          label="Event Setup Tasks"
          on={layers.eventTasks}
          onClick={() => onLayers({ ...layers, eventTasks: !layers.eventTasks })}
          dot="bg-violet-400"
        />
      </div>

      {/* dropdown filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Select
          value={values.building}
          onChange={(e) => set('building', e.target.value)}
          className={selectClass}
        >
          <option value="">All Buildings</option>
          {buildings.map((building) => (
            <option key={building} value={building}>{building}</option>
          ))}
        </Select>
        <Select
          value={values.location}
          onChange={(e) => set('location', e.target.value)}
          className={selectClass}
        >
          <option value="">All Locations</option>
          {locations.map((location) => (
            <option key={location} value={location}>{location}</option>
          ))}
        </Select>
        <Input
          type="date"
          value={values.targetDate}
          onChange={(e) => set('targetDate', e.target.value)}
          className={selectClass}
          aria-label="Target date"
          title="Target date"
        />
        <Select
          value={values.status}
          onChange={(e) => set('status', e.target.value)}
          className={selectClass}
        >
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="Ongoing">Ongoing</option>
          <option value="Resolved/Closed">Resolved / Closed</option>
        </Select>
        <Select
          value={values.priority}
          onChange={(e) => set('priority', e.target.value)}
          className={selectClass}
        >
          <option value="">All Priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
        </Select>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange({ building: '', location: '', targetDate: '', status: '', priority: '' })}
        >
          <RotateCcw size={13} /> Reset Filters
        </Button>
      </div>
    </div>
  );
}

export { Maximize2 };
