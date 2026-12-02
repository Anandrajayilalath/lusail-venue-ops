import { Filter, X } from 'lucide-react';
import { Select, Button, Input } from '@/components/ui/Primitives';

const selectCls = 'text-xs py-1.5';

function uniqueTicketValues(issues, key) {
  return Array.from(
    new Set(issues.map((issue) => issue[key]).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));
}

export function Filters({ issues, lists, values, onChange }) {
  const buildings = uniqueTicketValues(issues, 'building');
  const locations = uniqueTicketValues(issues, 'location');
  const statuses = uniqueTicketValues(issues, 'status');
  const scopes = uniqueTicketValues(issues, 'scope');
  const owners = uniqueTicketValues(issues, 'assignedOwner');
  const priorities = uniqueTicketValues(issues, 'priority');
  const set = (key, value) => onChange({ ...values, [key]: value });

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-slate-300 text-xs font-medium">
          <Filter size={14} /> Filter issues
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            onChange({
              status: '',
              building: '',
              location: '',
              floor: '',
              scope: '',
              owner: '',
              resolvedByOwner: '',
              priority: '',
              reportedDate: '',
              essentialOnly: false,
            })
          }
        >
          <X size={13} /> Clear
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        <Select
          value={values.building}
          onChange={(e) => set('building', e.target.value)}
          className={selectCls}
        >
          <option value="">All Buildings</option>
          {buildings.map((building) => (
            <option key={building} value={building}>
              {building}
            </option>
          ))}
        </Select>

        <div className="relative">
          <Input
            list="ticket-location-suggestions"
            value={values.location}
            onChange={(e) => set('location', e.target.value)}
            placeholder="All Locations"
            className="text-xs py-1.5"
          />
          <datalist id="ticket-location-suggestions">
            {locations.map((location) => (
              <option key={location} value={location} />
            ))}
            <option value="Other" />
          </datalist>
        </div>

        <Select
          value={values.status}
          onChange={(e) => set('status', e.target.value)}
          className={selectCls}
        >
          <option value="">All Statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </Select>

        <Select
          value={values.scope}
          onChange={(e) => set('scope', e.target.value)}
          className={selectCls}
        >
          <option value="">All Scopes</option>
          {scopes.map((scope) => (
            <option key={scope} value={scope}>
              {scope}
            </option>
          ))}
        </Select>

        <Select
          value={values.owner}
          onChange={(e) => set('owner', e.target.value)}
          className={selectCls}
        >
          <option value="">All Owner Teams</option>
          {owners.map((owner) => (
            <option key={owner} value={owner}>
              {owner}
            </option>
          ))}
        </Select>

        <Select
          value={values.priority}
          onChange={(e) => set('priority', e.target.value)}
          className={selectCls}
        >
          <option value="">All Priorities</option>
          {priorities.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </Select>

        <Input
          type="date"
          value={values.reportedDate}
          onChange={(e) => set('reportedDate', e.target.value)}
          className="text-xs py-1.5"
          aria-label="Reported date"
          title="Reported date"
        />

        <label
          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition ${
            values.essentialOnly
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
              : 'bg-slate-800/70 text-slate-300 border-slate-700'
          }`}
        >
          <input
            type="checkbox"
            checked={!!values.essentialOnly}
            onChange={(e) => set('essentialOnly', e.target.checked)}
            className="accent-rose-500"
          />
          Essential only
        </label>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Options are based on registered tickets. Type a location to search any matching ticket.
      </p>
    </div>
  );
}
