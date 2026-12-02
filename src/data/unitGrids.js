// Unit selector grids shown under the Location dropdown in the Register Issue
// form. Each known location gets a clickable grid of units; picking a unit
// saves only the unit number / letter in its own field (e.g. "01", "A") and
// never touches Sub-Location.

function numberUnits(count, { columns, pad = 0 } = {}) {
  const units = [];
  for (let n = 1; n <= count; n++) {
    const num = pad ? String(n).padStart(pad, '0') : String(n);
    units.push({ label: num, value: num });
  }
  return { kind: 'grid', columns: columns || 10, units };
}

export const TOILET_TYPES = ['Male', 'Female', 'Accessible', 'Marshal'];

// Returns a grid descriptor for a location, or null when the location has no
// unit grid (an optional text input is shown instead). Workshop units come
// from the editable Backend Lists entry.
export function getUnitGrid(location, workshopItems) {
  const loc = String(location || '');
  if (!loc) return null;

  if (loc.startsWith('Garage')) return numberUnits(50, { columns: 10 });
  if (loc.startsWith('Villa')) return numberUnits(16, { columns: 4, pad: 2 });
  if (loc.startsWith('Lounge')) {
    return {
      kind: 'grid',
      columns: 4,
      units: ['A', 'B', 'C', 'D', '1', '2', '3', '4'].map((x) => ({
        label: x,
        value: x,
      })),
    };
  }
  if (loc.startsWith('Toilet') || loc.startsWith('Lavatory')) {
    return { kind: 'toilet', count: 15 };
  }
  if (loc.startsWith('Tunnel')) return numberUnits(6, { columns: 6 });
  if (loc.startsWith('Turn')) return numberUnits(16, { columns: 4, label: (n) => `T${n}` });
  if (loc.startsWith('Workshop')) {
    const items =
      Array.isArray(workshopItems) && workshopItems.length > 0
        ? workshopItems
        : Array.from({ length: 10 }, (_, i) => `Workshop ${i + 1}`);
    return {
      kind: 'grid',
      columns: 5,
      units: items.map((item) => ({
        label: String(item).replace(/^Workshop\s*/i, ''),
        value: String(item).replace(/^Workshop\s*/i, ''),
      })),
    };
  }
  return null;
}

// Human label for the selected unit inside the grid / breadcrumb.
export function formatUnit(grid, unitNumber) {
  if (!unitNumber) return '';
  if (grid?.kind === 'toilet') return String(unitNumber);
  return String(unitNumber);
}
