// Repeat-fault detection shared by RegisterIssueModal and TicketCard.
// Scans past closed/resolved tickets to tell an asset defect (same item
// failing again) from an underlying location/scope problem (different items
// failing in the same spot).

const norm = (s) => String(s || '').trim().toLowerCase();

const isResolved = (i) =>
  i.status === 'Verified & Closed' || i.status === 'Resolved' || i.status === 'Closed';

export function repeatFaultFor(issue, issues) {
  const past = (issues || []).filter((i) => i.id !== issue.id && isResolved(i));
  const itemName = norm(issue?.itemName);
  const building = norm(issue?.building);
  const location = norm(issue?.location || issue?.customLocation);
  const scope = norm(issue?.scope);

  const collect = (matches) => ({
    count: matches.length + 1,
    matches,
    rootCauses: [...new Set(matches.map((i) => i.rootCause).filter(Boolean))],
    ticketIds: matches.map((i) => i.id),
  });

  if (itemName && building) {
    const itemMatches = past.filter(
      (i) => norm(i.building) === building && norm(i.itemName) === itemName
    );
    if (itemMatches.length >= 1) {
      return { kind: 'Repeat Item Fault', ...collect(itemMatches) };
    }
  }

  if (building && location) {
    const areaMatches = past.filter(
      (i) =>
        norm(i.building) === building &&
        norm(i.location) === location &&
        (!scope || norm(i.scope) === scope) &&
        (!itemName || norm(i.itemName) !== itemName)
    );
    if (areaMatches.length >= 1) {
      return { kind: 'Repeat Area / Scope Fault', ...collect(areaMatches) };
    }
  }

  return null;
}
