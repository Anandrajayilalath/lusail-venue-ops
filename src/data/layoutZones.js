export const DEFAULT_LAYOUT_ZONES = [
  { id: 'paddock', name: 'Paddock', x: 58, y: 38, width: 18, height: 22 },
  { id: 'pit-building', name: 'Pit Building', x: 43, y: 33, width: 15, height: 15 },
  { id: 'main-grandstand', name: 'Main Grandstand', x: 28, y: 28, width: 14, height: 16 },
  { id: 'fanzone', name: 'Fanzone', x: 28, y: 46, width: 20, height: 9 },
  { id: 'media-center', name: 'Media Center', x: 45, y: 20, width: 8, height: 10 },
  { id: 'race-control', name: 'Race Control Tower', x: 73, y: 27, width: 7, height: 12 },
  { id: 'majlis', name: 'Majlis Building', x: 20, y: 31, width: 8, height: 10 },
  { id: 'admin', name: 'Administration Building', x: 12, y: 18, width: 9, height: 10 },
  { id: 'commentary', name: 'Commentary Booth', x: 22, y: 18, width: 7, height: 8 },
  { id: 'vvip', name: 'VVIP Building', x: 12, y: 31, width: 7, height: 8 },
  { id: 'medical', name: 'Medical Center', x: 82, y: 29, width: 7, height: 9 },
  { id: 'academy', name: 'Academy Building', x: 7, y: 15, width: 9, height: 11 },
  { id: 'karting', name: 'Karting Area', x: 7, y: 42, width: 12, height: 12 },
  { id: 'welcome', name: 'Welcome Center', x: 80, y: 46, width: 8, height: 8 },
  { id: 'accreditation', name: 'Accreditation Center', x: 83, y: 17, width: 10, height: 9 },
  { id: 'staff-accommodation', name: 'Staff Accommodation', x: 5, y: 62, width: 12, height: 10 },
  { id: 'tunnels', name: 'Tunnels', x: 21, y: 58, width: 9, height: 7 },
  { id: 'substations', name: 'Substations', x: 75, y: 62, width: 10, height: 8 },
  { id: 'lavatory', name: 'Lavatory Buildings', x: 52, y: 62, width: 8, height: 7 },
];

export const DEFAULT_LAYOUT = {
  path: null,
  url: null,
  zones: DEFAULT_LAYOUT_ZONES,
  width: 1600,
  height: 900,
};

export function normalizeBuildingName(building) {
  const value = String(building || '').toLowerCase();
  if (value.includes('grandstand')) return 'Main Grandstand';
  if (value.includes('admin')) return 'Administration Building';
  if (value.includes('commentary')) return 'Commentary Booth';
  if (value.includes('toilet') || value.includes('lavatory')) return 'Lavatory Buildings';
  return building;
}

export function findZoneForBuilding(building, zones) {
  const normalized = normalizeBuildingName(building);
  return zones.find((zone) => zone.name === normalized) || null;
}

function numberFromText(value) {
  const match = String(value || '').match(/\d+/);
  return match ? Number(match[0]) : null;
}

function ratio(index, total) {
  if (!index || !total || total <= 1) return 0.5;
  return Math.max(0, Math.min(1, (index - 1) / (total - 1)));
}

export function getAutoCoordinates(issue, zones) {
  const zone = findZoneForBuilding(issue.building, zones);
  if (!zone) return { x: 50, y: 50, building: issue.building };

  const text = `${issue.location || ''} ${issue.subLocation || ''}`;
  const normalized = normalizeBuildingName(issue.building);
  let xRatio = 0.5;
  let yRatio = 0.5;

  if (normalized === 'Paddock') {
    const villa = numberFromText(text);
    xRatio = villa ? 0.85 - ratio(villa, 16) * 0.7 : 0.5;
    yRatio = 0.5;
  } else if (normalized === 'Pit Building') {
    const garage = numberFromText(text);
    const lounge = text.match(/lounge\s*([a-d])/i)?.[1]?.toUpperCase();
    if (lounge && ['FF', 'SF'].some((floor) => issue.floor?.startsWith(floor))) {
      xRatio = ['A', 'B'].includes(lounge) ? 0.75 : 0.25;
      yRatio = lounge === 'A' || lounge === 'C' ? 0.3 : 0.7;
    } else {
      xRatio = garage ? 0.85 - ratio(garage, 50) * 0.7 : 0.5;
      yRatio = issue.floor?.startsWith('GF') ? 0.7 : 0.35;
    }
  } else if (normalized === 'Main Grandstand') {
    const spiral = text.match(/spiral\s*([a-f])/i)?.[1]?.toUpperCase();
    xRatio = spiral ? 0.9 - ratio('ABCDEF'.indexOf(spiral) + 1, 6) * 0.8 : 0.5;
    yRatio = 0.45;
  } else if (normalized === 'Fanzone') {
    xRatio = 0.5;
    yRatio = 0.78;
  } else {
    const seed = Array.from(String(issue.id || issue.location || 'LIC')).reduce(
      (sum, char) => sum + char.charCodeAt(0),
      0
    );
    xRatio = 0.2 + ((seed * 17) % 60) / 100;
    yRatio = 0.2 + ((seed * 29) % 60) / 100;
  }

  return {
    x: zone.x + zone.width * xRatio,
    y: zone.y + zone.height * yRatio,
    building: zone.name,
  };
}
