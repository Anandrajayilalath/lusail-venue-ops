import { useRef, useState } from 'react';
import { Plus, Minus, Maximize2 } from 'lucide-react';
import { getAutoCoordinates } from '@/data/layoutZones';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

export function pinColor(status) {
  const s = String(status || '');
  if (s.startsWith('Resolved') || s === 'Closed') return 'bg-emerald-400 border-emerald-100';
  if (s === 'Ongoing' || s === 'In Progress') return 'bg-amber-400 border-amber-100';
  return 'bg-rose-400 border-rose-100';
}

export function pinDot(status) {
  const s = String(status || '');
  if (s.startsWith('Resolved') || s === 'Closed') return 'bg-emerald-400';
  if (s === 'Ongoing' || s === 'In Progress') return 'bg-amber-400';
  return 'bg-rose-400';
}

function statusMatches(issueStatus, filterValue) {
  if (!filterValue) return true;
  if (filterValue === 'Resolved/Closed') {
    const s = String(issueStatus || '');
    return s.startsWith('Resolved') || s === 'Closed';
  }
  return issueStatus === filterValue;
}

export function VenueMap({
  layout,
  issues,
  zones,
  filters,
  editMode,
  selectedZoneId,
  onSelectZone,
  onZoneGeometry,
  onZoneRename,
  onIssuePosition,
  onSelectIssue,
  fullScreen = false,
  onExitFullScreen,
  ppmPins = [],
  overlayPins = [],
}) {
  const containerRef = useRef(null);
  const innerRef = useRef(null);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const [pinDrag, setPinDrag] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [inlineEditId, setInlineEditId] = useState(null);
  const [inlineName, setInlineName] = useState('');

  const toPercent = (clientX, clientY) => {
    const rect = innerRef.current.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const clampPan = (x, y, scale) => {
    const limit = ((scale - 1) / 2) * 100;
    return {
      x: Math.max(-limit, Math.min(limit, x)),
      y: Math.max(-limit, Math.min(limit, y)),
    };
  };

  const zoomBy = (delta) => {
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta));
    setZoom(next);
    setPan((p) => clampPan(p.x, p.y, next));
  };

  const zoomTo = (next) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    setZoom(clamped);
    setPan((p) => clampPan(p.x, p.y, clamped));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const findZoneAt = (x, y) =>
    zones.find(
      (z) => x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height
    ) || null;

  const startZoneDrag = (e, zone, mode) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    onSelectZone(zone.id);
    dragRef.current = {
      type: 'zone',
      id: zone.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origin: { ...zone },
    };
    containerRef.current.setPointerCapture(e.pointerId);
  };

  const startPinDrag = (e, issue, pos) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = { type: 'pin', id: issue.id };
    setPinDrag({ id: issue.id, x: pos.x, y: pos.y });
    containerRef.current.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.type === 'zone') {
      const rect = containerRef.current.getBoundingClientRect();
      const dx = ((e.clientX - drag.startX) / rect.width) * 100;
      const dy = ((e.clientY - drag.startY) / rect.height) * 100;
      const o = drag.origin;
      if (drag.mode === 'move') {
        onZoneGeometry(drag.id, {
          x: clamp(o.x + dx, 0, 100 - o.width),
          y: clamp(o.y + dy, 0, 100 - o.height),
        });
      } else {
        onZoneGeometry(drag.id, {
          width: clamp(o.width + dx, 2, 100 - o.x),
          height: clamp(o.height + dy, 2, 100 - o.y),
        });
      }
    } else if (drag.type === 'pan') {
      const rect = containerRef.current.getBoundingClientRect();
      const dx = ((e.clientX - drag.startX) / rect.width) * 100;
      const dy = ((e.clientY - drag.startY) / rect.height) * 100;
      setPan(clampPan(drag.origin.x + dx, drag.origin.y + dy, zoom));
    } else if (drag.type === 'pin') {
      const p = toPercent(e.clientX, e.clientY);
      setPinDrag({ id: drag.id, x: clamp(p.x), y: clamp(p.y) });
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.type === 'pin' && pinDrag?.id === drag.id) {
      const zone = findZoneAt(pinDrag.x, pinDrag.y);
      onIssuePosition(drag.id, pinDrag.x, pinDrag.y, zone?.name || null);
    }
    dragRef.current = null;
    setPinDrag(null);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    zoomTo(zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
  };

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      pinchRef.current = {
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        zoom,
      };
      dragRef.current = null;
    }
  };

  const handleTouchMove = (e) => {
    const pinch = pinchRef.current;
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      const [a, b] = e.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      zoomTo(pinch.zoom * (dist / pinch.dist));
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current = null;
  };

  const commitInlineRename = (zoneId) => {
    const trimmed = inlineName.trim();
    if (trimmed && onZoneRename) {
      onZoneRename(zoneId, trimmed);
    }
    setInlineEditId(null);
  };

  const visible = issues.filter((issue) => {
    if (filters.building && issue.building !== filters.building) return false;
    if (filters.location && issue.location !== filters.location) return false;
    if (!statusMatches(issue.status, filters.status)) return false;
    if (filters.priority && issue.priority !== filters.priority) return false;
    if (filters.essentialOnly && !issue.essential) return false;
    if (
      filters.reportedDate &&
      String(issue.createdAt || '').slice(0, 10) !== filters.reportedDate
    )
      return false;
    return true;
  });

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onPointerDown={(e) => {
        if (editMode) onSelectZone(null);
        if (zoom > 1) {
          dragRef.current = {
            type: 'pan',
            startX: e.clientX,
            startY: e.clientY,
            origin: pan,
          };
          containerRef.current.setPointerCapture(e.pointerId);
        }
      }}
      className={`relative w-full overflow-hidden select-none ${
        fullScreen ? 'h-full rounded-none' : 'aspect-[16/9] rounded-2xl border'
      } ${
        editMode
          ? 'border-sky-500/60 cursor-crosshair'
          : zoom > 1
            ? 'border-slate-800 cursor-grab active:cursor-grabbing'
            : 'border-slate-800 cursor-default'
      }`}
      style={{ touchAction: 'none' }}
    >
      <div
        ref={innerRef}
        className="absolute inset-0 transition-transform duration-200 ease-out"
        style={{
          transform: `scale(${zoom}) translate(${pan.x}%, ${pan.y}%)`,
          ['--map-zoom']: zoom,
        }}
      >
        {/* background: uploaded key plan or decorative fallback */}
        {layout.url ? (
          <img
            src={layout.url}
            alt="Venue layout"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <>
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900" />
            <div
              className="absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            <svg
              className="absolute inset-0 w-full h-full opacity-15"
              viewBox="0 0 800 450"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
            >
              <path
                d="M80 280 Q140 120 260 160 T520 200 Q620 220 700 140 T760 300 Q700 380 560 350 T300 360 Q160 380 80 280 Z"
                stroke="#38bdf8"
                strokeWidth="3"
                strokeDasharray="6 8"
              />
            </svg>
          </>
        )}

        {/* zones */}
        {zones.map((zone) => {
          const selected = editMode && selectedZoneId === zone.id;
          const isRenaming = editMode && inlineEditId === zone.id;
          return (
            <div
              key={zone.id}
              onPointerDown={(e) => {
                if (isRenaming) {
                  e.stopPropagation();
                  return;
                }
                startZoneDrag(e, zone, 'move');
              }}
              onDoubleClick={(e) => {
                if (!editMode) return;
                e.stopPropagation();
                onSelectZone(zone.id);
                setInlineEditId(zone.id);
                setInlineName(zone.name || '');
              }}
              className={`absolute rounded border transition-colors ${
                editMode ? 'cursor-move' : 'pointer-events-none'
              } ${
                selected
                  ? 'border-sky-400 bg-sky-500/25 z-20'
                  : editMode
                    ? 'border-dashed border-sky-500/50 bg-sky-500/10 hover:bg-sky-500/20'
                    : 'border-sky-400/30 bg-sky-400/10'
              }`}
              style={{
                left: `${zone.x}%`,
                top: `${zone.y}%`,
                width: `${zone.width}%`,
                height: `${zone.height}%`,
              }}
            >
              {isRenaming ? (
                <input
                  type="text"
                  value={inlineName}
                  autoFocus
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => setInlineName(e.target.value)}
                  onBlur={() => commitInlineRename(zone.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineRename(zone.id);
                    if (e.key === 'Escape') setInlineEditId(null);
                  }}
                  className="absolute left-1 top-1 z-30 rounded bg-slate-950 border border-sky-400 px-1.5 py-0.5 text-[11px] font-medium text-white shadow-lg focus:outline-none min-w-[140px]"
                  style={{ transform: `scale(calc(1 / var(--map-zoom)))`, transformOrigin: 'top left' }}
                />
              ) : (
                <span
                  className="absolute left-1 top-0.5 text-[10px] leading-tight font-semibold text-slate-950 bg-sky-200/90 rounded px-1 py-0.2 shadow-sm max-w-full line-clamp-2 origin-top-left"
                  style={{ transform: `scale(calc(1 / var(--map-zoom)))` }}
                  title={editMode ? 'Double-click or use the toolbar above to rename' : zone.name}
                >
                  {zone.name}
                </span>
              )}
              {editMode && selected && (
                <span
                  onPointerDown={(e) => startZoneDrag(e, zone, 'resize')}
                  className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-sky-400 border-2 border-slate-950 cursor-nwse-resize"
                  title="Drag corner to resize"
                />
              )}
            </div>
          );
        })}

        {/* ticket pins */}
        {visible.map((issue) => {
          const auto = getAutoCoordinates(issue, zones);
          const pos =
            pinDrag?.id === issue.id
              ? pinDrag
              : {
                  x: issue.mapX ?? auto.x,
                  y: issue.mapY ?? auto.y,
                };
          return (
            <button
              key={issue.id}
              type="button"
              onPointerDown={(e) => startPinDrag(e, issue, pos)}
              onClick={() => !editMode && onSelectIssue(issue)}
              className={`absolute z-10 group ${editMode ? 'cursor-grab' : 'cursor-pointer'}`}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate(-50%, -50%) scale(calc(1 / var(--map-zoom)))',
              }}
              title={`${issue.id} — ${issue.building}`}
              aria-label={`Ticket ${issue.id}`}
            >
              <span
                className={`block w-3.5 h-3.5 rounded-full border-2 shadow-lg shadow-slate-950/60 ${
                  pinColor(issue.status)
                }`}
              />
            </button>
          );
        })}

        {/* PPM inspection overlay — blue diamonds */}
        {ppmPins.map((pin) => (
          <div
            key={pin.id}
            className="absolute z-10 pointer-events-none"
            style={{
              left: `${pin.x}%`,
              top: `${pin.y}%`,
              transform: 'translate(-50%, -50%) scale(calc(1 / var(--map-zoom)))',
            }}
            title={`PPM: ${pin.label} (${pin.detail})`}
          >
            <span className="block w-3 h-3 bg-sky-400 rotate-45 rounded-[2px] border border-sky-100 shadow-lg shadow-slate-950/60" />
          </div>
        ))}

        {/* Event setup task overlay — purple squares */}
        {overlayPins.map((pin) => (
          <div
            key={pin.id}
            className="absolute z-10 pointer-events-none"
            style={{
              left: `${pin.x}%`,
              top: `${pin.y}%`,
              transform: 'translate(-50%, -50%) scale(calc(1 / var(--map-zoom)))',
            }}
            title={`Event setup: ${pin.label} (${pin.detail})`}
          >
            <span className="block w-3 h-3 bg-violet-400 rounded-[2px] border border-violet-100 shadow-lg shadow-slate-950/60" />
          </div>
        ))}
      </div>

      {/* Zoom controls */}
      <div
        className="absolute right-3 bottom-3 z-30 flex flex-col rounded-xl border border-slate-700 bg-slate-900/90 backdrop-blur shadow-lg overflow-hidden"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomBy(ZOOM_STEP)}
          disabled={zoom >= MAX_ZOOM}
          className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition"
          aria-label="Zoom in"
          title="Zoom in"
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(-ZOOM_STEP)}
          disabled={zoom <= MIN_ZOOM}
          className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition border-t border-slate-800"
          aria-label="Zoom out"
          title="Zoom out"
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          onClick={resetView}
          disabled={zoom === 1}
          className="p-2.5 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition border-t border-slate-800"
          aria-label="Reset zoom"
          title="Reset view"
        >
          <Maximize2 size={16} />
        </button>
      </div>
    </div>
  );
}
