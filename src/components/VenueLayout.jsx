import { useMemo, useRef, useState } from 'react';
import {
  Pencil,
  Save,
  X,
  Upload,
  Plus,
  Trash2,
  Map as MapIcon,
  Lock,
  Globe,
  RotateCcw,
  ShieldCheck,
  ShieldX,
  Maximize2,
  Tag,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button, Badge } from '@/components/ui/Primitives';
import { MapFilters } from '@/components/layout/MapFilters';
import { VenueMap, pinDot } from '@/components/layout/VenueMap';
import { getPpmTasks } from '@/services/ppmService';
import { getEventTasks } from '@/services/eventService';
import { priorityClasses, statusClasses, formatDateTime, locationPath } from '@/utils/format';

const EMPTY_FILTERS = {
  building: '',
  location: '',
  targetDate: '',
  status: '',
  priority: '',
};

const EMPTY_LAYERS = { issues: true, essentialOnly: false, ppm: false, eventTasks: false };

function openOn(issue) {
  const s = String(issue.status || '');
  return !(s.startsWith('Resolved') || s === 'Closed');
}

export function VenueLayout({ onGoToIssues }) {
  const {
    settings,
    isStaff,
    togglePrivateMode,
    venueLayout,
    uploadVenueLayoutImage,
    saveVenueLayout,
    refreshVenueLayout,
    issues,
    updateIssue,
    lists,
  } = useApp();

  const fileRef = useRef(null);
  const [editMode, setEditMode] = useState(false);
  const [draftZones, setDraftZones] = useState(null);
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [layers, setLayers] = useState(EMPTY_LAYERS);
  const [showLabels, setShowLabels] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [ppmTasks, setPpmTasks] = useState([]);
  const [eventTasks, setEventTasks] = useState([]);

  const zones = editMode ? draftZones : venueLayout.zones;
  const selectedZone = editMode ? (draftZones || []).find((z) => z.id === selectedZoneId) || null : null;
  const isPublic = !settings.privateMode;

  const ensureLayers = async () => {
    if (ppmTasks.length === 0) {
      try {
        setPpmTasks(await getPpmTasks());
      } catch {
        /* layer simply stays empty */
      }
    }
    if (eventTasks.length === 0) {
      try {
        setEventTasks(await getEventTasks());
      } catch {
        /* layer simply stays empty */
      }
    }
  };

  const toggleLayers = (next) => {
    setLayers(next);
    if (next.ppm || next.eventTasks) ensureLayers(); 
  };

  const startEditing = () => {
    setDraftZones(venueLayout.zones.map((z) => ({ ...z })));
    setSelectedZoneId(null);
    setEditMode(true);
  };

  const cancelEditing = () => {
    setDraftZones(null);
    setSelectedZoneId(null);
    setEditMode(false);
    setError('');
  };

  const saveEditing = async () => {
    setSaving(true);
    setError('');
    try {
      await saveVenueLayout({ ...venueLayout, zones: draftZones });
      setEditMode(false);
      setDraftZones(null);
      setSelectedZoneId(null);
    } catch {
      setError('Could not save the layout. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      await uploadVenueLayoutImage(file);
    } catch {
      setError('The image could not be uploaded. Use a PNG or JPEG up to 20 MB.');
    } finally {
      setUploading(false);
    }
  };

  const addZone = () => {
    const id = `zone-${Date.now()}`;
    setDraftZones((zs) => [
      ...zs,
      { id, name: 'New Area', x: 40, y: 40, width: 12, height: 12 },
    ]);
    setSelectedZoneId(id);
  };

  const updateZoneGeometry = (id, patch) => {
    setDraftZones((zs) => zs.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  };

  const renameZone = (id, name) => {
    setDraftZones((zs) => zs.map((z) => (z.id === id ? { ...z, name } : z)));
  };

  const deleteZone = (id) => {
    setDraftZones((zs) => zs.filter((z) => z.id !== id));
    setSelectedZoneId((cur) => (cur === id ? null : cur));
  };

  const handleIssuePosition = async (issueId, x, y, building) => {
    try {
      await updateIssue(issueId, { mapX: x, mapY: y, mapBuilding: building });
    } catch {
      setError('Could not save the ticket position.');
    }
  };

  const filteredIssues = useMemo(() => {
    const matches = (issue) => {
      if (filters.building && issue.building !== filters.building) return false;
      if (filters.location && issue.location !== filters.location) return false;
      if (filters.priority && issue.priority !== filters.priority) return false;
      if (layers.essentialOnly && !issue.essential) return false;
      if (filters.targetDate && String(issue.createdAt || '').slice(0, 10) > filters.targetDate)
        return false;
      if (filters.status) {
        const s = String(issue.status || '');
        const ok =
          filters.status === 'Resolved/Closed'
            ? s.startsWith('Resolved') || s === 'Closed'
            : issue.status === filters.status;
        if (!ok) return false;
      }
      return true;
    };
    return issues.filter(matches);
  }, [issues, filters, layers.essentialOnly]);

  const ppmPins = useMemo(() => {
    if (!layers.ppm) return [];
    return ppmTasks
      .filter((p) => p.status !== 'Completed')
      .filter((p) => !filters.targetDate || (p.nextDueDate && p.nextDueDate <= filters.targetDate))
      .filter((p) => !filters.building || p.building === filters.building)
      .map((p, i) => ({
        id: `ppm-${p.id ?? i}`,
        label: p.asset || p.item || 'PPM',
        detail: `${p.frequency || ''} · due ${p.nextDueDate || '—'}`,
        x: 12 + ((i * 7) % 76),
        y: 12 + ((i * 13) % 76),
      }));
  }, [layers.ppm, ppmTasks, filters.targetDate, filters.building]);

  const eventPins = useMemo(() => {
    if (!layers.eventTasks) return [];
    return eventTasks
      .filter((t) => t.status !== 'Close')
      .filter((t) => !filters.building || t.building === filters.building)
      .map((t, i) => {
        const zone = zones.find(
          (z) =>
            (t.building && z.name === t.building) ||
            (t.location && z.name.toLowerCase().includes(String(t.location).toLowerCase().slice(0, 6)))
        );
        const base = zone
          ? { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 }
          : { x: 15 + ((i * 9) % 70), y: 15 + ((i * 17) % 70) };
        return {
          id: `evt-${t.id}`,
          label: t.ref || `Task ${t.id}`,
          detail: `${t.description?.slice(0, 60) || ''} · ${t.eventDate || ''}`,
          x: base.x + ((i % 3) - 1) * 2,
          y: base.y + ((i % 2) - 0.5) * 3,
        };
      });
  }, [layers.eventTasks, eventTasks, filters.building, zones]);

  const selectedIssue = filteredIssues.find((i) => i.id === selectedIssueId) || null;

  const readiness = useMemo(() => {
    const scoped = filters.building
      ? issues.filter((i) => i.building === filters.building)
      : issues;
    return {
      essential: scoped.filter((i) => i.essential && openOn(i)).length,
      minor: scoped.filter((i) => !i.essential && openOn(i)).length,
    };
  }, [issues, filters.building]);

  const readinessBadge = (
    <ReadinessBadge
      essential={readiness.essential}
      minor={readiness.minor}
      building={filters.building}
      onViewIssues={isStaff ? onGoToIssues : undefined}
    />
  );

  if (!isStaff) {
    if (!isPublic) {
      return (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-8 text-center">
          <Lock className="mx-auto text-amber-300" size={28} />
          <h3 className="mt-3 text-sm font-semibold text-amber-200">
            Venue layout is private
          </h3>
          <p className="mt-1 text-xs text-amber-200/70">
            Staff have temporarily hidden the venue map from public view.
          </p>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <MapIcon size={14} />
            Live map of open issues across the venue
          </div>
          <Button variant="secondary" size="sm" onClick={() => setFullScreen(true)}>
            <Maximize2 size={14} /> Full Screen Map
          </Button>
        </div>
        {readinessBadge}
        <MapFilters
          issues={issues}
          zones={venueLayout.zones}
          values={filters}
          onChange={setFilters}
          layers={layers}
          onLayers={toggleLayers}
        />
        <VenueMap
          layout={venueLayout}
          issues={layers.issues ? issues : []}
          zones={venueLayout.zones}
          filters={filters}
          editMode={false}
          showLabels={showLabels}
          fullScreen={false}
          onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
          overlayPins={eventPins}
          ppmPins={ppmPins}
        />
        {selectedIssue && (
          <IssueDetailCard issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
        )}
        {fullScreen && (
          <FullScreenOverlay
            onExit={() => setFullScreen(false)}
            filters={filters}
            onFilters={setFilters}
            layers={layers}
            onLayers={toggleLayers}
            issues={issues}
            zones={venueLayout.zones}
            layout={venueLayout}
            readiness={readinessBadge}
            ppmPins={ppmPins}
            eventPins={eventPins}
            showLabels={showLabels}
          />
        )}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {editMode ? (
            <>
              <Button variant="primary" size="sm" onClick={saveEditing} disabled={saving}>
                <Save size={14} /> {saving ? 'Saving…' : 'Save Layout'}
              </Button>
              <Button variant="outline" size="sm" onClick={cancelEditing}>
                <X size={14} /> Cancel
              </Button>
              <Button variant="secondary" size="sm" onClick={addZone}>
                <Plus size={14} /> Add Area
              </Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={startEditing}>
              <Pencil size={14} /> Edit Areas
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={14} /> {uploading ? 'Uploading…' : venueLayout.url ? 'Replace Map Image' : 'Upload Map Image'}
          </Button>
          <span className="text-[11px] text-slate-400">
            Recommended: 2560×1440 px (16:9 JPEG/PNG, under 5 MB)
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              handleUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button variant="ghost" size="sm" onClick={() => refreshVenueLayout()}>
            <RotateCcw size={14} /> Refresh
          </Button>
          <Button variant="accent" size="sm" onClick={() => setFullScreen(true)}>
            <Maximize2 size={14} /> Full Screen Map
          </Button>
        </div>
        <Button
          variant={isPublic ? 'success' : 'outline'}
          size="sm"
          onClick={() => togglePrivateMode(!isPublic)}
        >
          {isPublic ? <Globe size={14} /> : <Lock size={14} />}
          {isPublic ? 'Public' : 'Private'}
        </Button>
      </div>

      {editMode && selectedZone && (
        <div className="rounded-xl border border-sky-500/40 bg-slate-900/95 p-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-sky-300">Selected Area:</span>
          <input
            type="text"
            value={selectedZone.name || ''}
            onChange={(e) => renameZone(selectedZone.id, e.target.value)}
            placeholder="Type Area / Building Name…"
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-100 w-56 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <select
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              renameZone(selectedZone.id, e.target.value);
            }}
            className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs text-slate-200 max-w-xs"
          >
            <option value="">Link to Building / Location…</option>
            {(lists?.buildings || []).map((b) => (
              <option key={`b-${b}`} value={b}>
                Building: {b}
              </option>
            ))}
            {(lists?.locations || []).map((loc) => (
              <option key={`l-${loc}`} value={loc}>
                Location: {loc}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-slate-400">
            Position: {Math.round(selectedZone.x)}%, {Math.round(selectedZone.y)}% · Size:{' '}
            {Math.round(selectedZone.width)}% × {Math.round(selectedZone.height)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => deleteZone(selectedZone.id)}
            className="ml-auto text-rose-300 border-rose-500/40 hover:bg-rose-500/15"
          >
            <Trash2 size={13} /> Delete Area
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {readinessBadge}

      <MapFilters
        issues={issues}
        zones={venueLayout.zones}
        values={filters}
        onChange={setFilters}
        layers={layers}
        onLayers={toggleLayers}
      />

      <VenueMap
        layout={venueLayout}
        issues={layers.issues ? filteredIssues : []}
        zones={zones}
        filters={filters}
        editMode={editMode}
        showLabels={showLabels}
        selectedZoneId={selectedZoneId}
        onSelectZone={setSelectedZoneId}
        onZoneGeometry={updateZoneGeometry}
        onZoneRename={renameZone}
        onIssuePosition={handleIssuePosition}
        onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
        ppmPins={ppmPins}
        overlayPins={eventPins}
      />

      <div className="flex items-center justify-between gap-4 text-[11px] text-slate-400 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Ongoing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Resolved / Closed
          </span>
          {layers.ppm && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-sky-400 rotate-45 rounded-[2px]" /> PPM due
            </span>
          )}
          {layers.eventTasks && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-violet-400 rounded-[2px]" /> Event setup
            </span>
          )}
          {editMode && (
            <span className="text-sky-300">
              Click an area to edit its name or link a building above; drag to move or resize; drag a pin to reposition its ticket.
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowLabels((s) => !s)}
          className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300 hover:text-sky-300 hover:border-sky-500/40 transition"
        >
          <Tag size={12} />
          {showLabels ? 'Hide Area Labels' : 'Show Area Labels'}
        </button>
      </div>

      {selectedIssue && (
        <IssueDetailCard issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
      )}

      {!editMode && filteredIssues.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 divide-y divide-slate-800">
          {filteredIssues.slice(0, 8).map((issue) => (
            <button
              key={issue.id}
              onClick={() => setSelectedIssueId(issue.id)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-slate-800/50 transition"
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${pinDot(issue.status)}`} />
              <span className="text-xs font-medium text-slate-200 w-20 shrink-0">{issue.id}</span>
              <span className="flex-1 min-w-0 text-xs text-slate-400 truncate">
                {issue.building} — {issue.location}
              </span>
              <Badge className={`shrink-0 ${priorityClasses(issue.priority)}`}>
                {issue.priority}
              </Badge>
            </button>
          ))}
        </div>
      )}

      {fullScreen && (
        <FullScreenOverlay
          onExit={() => setFullScreen(false)}
          filters={filters}
          onFilters={setFilters}
          layers={layers}
          onLayers={toggleLayers}
          issues={layers.issues ? filteredIssues : []}
          zones={zones}
          layout={venueLayout}
          readiness={readinessBadge}
          ppmPins={ppmPins}
          eventPins={eventPins}
          showLabels={showLabels}
        />
      )}
    </div>
  );
}

function FullScreenOverlay({
  onExit,
  filters,
  onFilters,
  layers,
  onLayers,
  issues,
  zones,
  layout,
  readiness,
  ppmPins,
  eventPins,
  showLabels = true,
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      <div className="absolute top-2 left-2 right-2 z-40 pointer-events-none space-y-2">
        <div className="pointer-events-auto flex items-center gap-2 justify-end">
          {readiness}
          <Button variant="outline" size="sm" onClick={onExit}>
            <X size={14} /> Exit Full Screen
          </Button>
        </div>
        <div className="pointer-events-auto">
          <MapFilters
            issues={issues}
            zones={zones}
            values={filters}
            onChange={onFilters}
            layers={layers}
            onLayers={toggleLayers}
          />
        </div>
      </div>
      <VenueMap
        layout={layout}
        issues={issues}
        zones={zones}
        filters={filters}
        editMode={false}
        showLabels={showLabels}
        fullScreen
        onSelectIssue={() => {}}
        ppmPins={ppmPins}
        overlayPins={eventPins}
      />
    </div>
  );
}
function ReadinessBadge({ essential, minor, building, onViewIssues }) {
  const scope = building || 'Overall Venue';
  if (essential > 0) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300">
          <ShieldX size={14} />
          NOT READY — {essential} Essential Issue{essential > 1 ? 's' : ''} Pending
          <span className="font-normal text-red-200/70">· {scope}</span>
        </span>
        {onViewIssues && (
          <button
            onClick={onViewIssues}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2"
          >
            View in Issues &amp; Observations
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
        <ShieldCheck size={14} />
        EVENT READY (0 Essential Issues)
        <span className="font-normal text-emerald-200/70">· {scope}</span>
      </span>
      {minor > 0 && (
        <span className="inline-flex items-center rounded-lg border border-slate-600/60 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-300">
          Minor/Aesthetic Open: {minor}
        </span>
      )}
    </div>
  );
}

function IssueDetailCard({ issue, onClose }) {
  return (
    <div className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4 relative">
      <button
        onClick={onClose}
        className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition"
        aria-label="Close ticket details"
      >
        <X size={16} />
      </button>
      <div className="flex items-center gap-2 flex-wrap pr-8">
        <span className="text-sm font-semibold text-slate-100">{issue.id}</span>
        <Badge className={statusClasses(issue.status)}>{issue.status}</Badge>
        <Badge className={priorityClasses(issue.priority)}>{issue.priority}</Badge>
        {issue.essential && (
          <Badge className="bg-red-500/15 text-red-300 border-red-500/40">Essential</Badge>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-300">{issue.description}</p>
      {locationPath(issue) && (
        <p className="mt-1.5 text-[11px] text-sky-300/90 font-medium break-words">
          {locationPath(issue)}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div>
          <dt className="text-slate-500">Building</dt>
          <dd className="text-slate-200">{issue.building}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Location</dt>
          <dd className="text-slate-200">{issue.location}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Owner</dt>
          <dd className="text-slate-200">{issue.assignedOwner || '—'}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Reported</dt>
          <dd className="text-slate-200">{formatDateTime(issue.createdAt)}</dd>
        </div>
      </dl>
    </div>
  );
}