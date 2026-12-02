// Multi-sheet PPM workbook export (.xlsx) matching the Facility PPM Roadmap
// & Inspection Tracker workbook layout.
import * as XLSX from 'xlsx';

function sheetFromRows(rows) {
  return XLSX.utils.aoa_to_sheet(rows);
}

function autoWidth(sheet, rowCount) {
  sheet['!cols'] = new Array(24).fill({ wch: 16 });
  return sheet;
}

export function exportPpmWorkbook({ tasks, inspections, assets }) {
  const wb = XLSX.utils.book_new();

  // ---- Sheet 1: Executive Summary ----
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'Completed').length;
  const openPending = tasks.filter(
    (t) => t.status === 'Scheduled' || t.status === 'In Progress' || t.status === 'Overdue'
  ).length;
  const overdue = tasks.filter(
    (t) => t.status === 'Overdue' || t.status === 'Action Required'
  ).length;
  const rectified = inspections.filter((i) => i.woStatus === 'Closed').length;
  const fails = inspections.filter((i) => i.result !== 'Pass');
  const repeated = fails.filter(
    (i) => fails.filter((f) => f.building === i.building && f.item === i.item).length > 1
  ).length;
  const completion = total ? Math.round((done / total) * 100) : 0;

  const summary = [
    ['Facility PPM Roadmap & Inspection Tracker — Executive Summary'],
    ['Venue', 'Lusail International Circuit'],
    ['Generated', new Date().toLocaleString()],
    [],
    ['Metric', 'Value'],
    ['Total Tasks', total],
    ['Inspections Done', done],
    ['Open / Pending', openPending],
    ['Repeated Issues (>1)', repeated],
    ['Overdue / Action Required', overdue],
    ['Rectified Issues', rectified],
    ['Completion %', `${completion}%`],
    [],
    ['Sub-Sheet Guide'],
    ['PPM Roadmap & Schedule', 'Full schedule with monthly (Jan–Dec) and weekly (W1–W52) due counts'],
    ['Asset Register', 'Master facility asset & item register'],
    ['Status & Logs', 'Inspection execution & rectification log'],
  ];
  XLSX.utils.book_append_sheet(wb, sheetFromRows(summary), 'Executive Summary');

  // ---- Sheet 2: PPM Roadmap & Schedule ----
  const monthHeaders = Array.from({ length: 12 }, (_, i) =>
    new Date(2026, i, 1).toLocaleString(undefined, { month: 'short' })
  );
  const roadmap = [
    [
      'SL No.', 'Building', 'Floor', 'Location', 'Location No./Letter', 'Room / Area',
      'Scope', 'Item / Machinery', 'Issue / Inspection Focus',
      'Repeat Count', 'Priority', 'Inspection Checklist / Scope', 'Frequency',
      'Assigned Tech / Vendor', 'Inspected By', 'Inspection Date', 'Inspection Time',
      'Next Due Date', 'Due Month', 'Due Qtr', 'Due Wk (1-52)',
      'Status', 'Open / Closed', 'Assigned To (If Issue)',
      'Rectified By', 'Rectified Date', 'Rectified Time',
      ...monthHeaders,
    ],
  ];
  tasks.forEach((t, idx) => {
    const due = t.nextDueDate ? new Date(t.nextDueDate) : null;
    const dueMonth = due ? monthHeaders[due.getMonth()] : '';
    const dueQtr = due ? `Q${Math.floor(due.getMonth() / 3) + 1}` : '';
    const weekOf = (d) => {
      if (!d) return '';
      const start = new Date(d.getFullYear(), 0, 1);
      return `W${Math.ceil(((d - start) / 86400000 + start.getDay() + 1) / 7)}`;
    };
    const monthMarks = monthHeaders.map((_, m) =>
      due && due.getMonth() === m ? 'X' : ''
    );
    roadmap.push([
      idx + 1, t.building, t.floor, t.location, t.locationNo, t.room,
      t.scope, t.item, t.focus,
      t.repeatCount ?? '', t.priority, t.checklist, t.frequency,
      t.assignedTech, t.inspectedBy, t.inspectionDate, t.inspectionTime,
      t.nextDueDate, dueMonth, dueQtr, weekOf(due),
      t.status, t.openClosed, t.assignedTo,
      t.rectifiedBy, t.rectifiedDate, t.rectifiedTime,
      ...monthMarks,
    ]);
  });
  XLSX.utils.book_append_sheet(wb, autoWidth(sheetFromRows(roadmap)), 'PPM Roadmap & Schedule');

  // ---- Sheet 3: Asset Register ----
  const register = [
    ['SL No.', 'Building', 'Floor', 'Location', 'Location No. / Letter', 'Room / Area',
     'Scope', 'Item / Machinery', 'Criticality', 'Owner / Contractor', 'Specification / Notes'],
  ];
  assets.forEach((a) => {
    register.push([
      a.id, a.building, a.floor, a.location, a.locationNo, a.room,
      a.scope, a.item, a.criticality, a.owner, a.specNotes,
    ]);
  });
  XLSX.utils.book_append_sheet(wb, autoWidth(sheetFromRows(register)), 'Asset Register');

  // ---- Sheet 4: Status & Logs ----
  const logs = [
    ['SL No.', 'Building', 'Floor', 'Location', 'Location No./Letter', 'Room / Area',
     'Scope', 'Item / Machinery', 'Logged Issue', 'Repeat Count',
     'Inspected By', 'Inspection Date', 'Inspection Time', 'Result',
     'Certificate / WO #', 'Assigned To', 'Rectified By', 'Rectified Date', 'Rectified Time',
     'WO Status (Open/Closed)'],
  ];
  inspections.forEach((i, idx) => {
    logs.push([
      idx + 1, i.building, i.floor, i.location, i.locationNo, i.room,
      i.scope, i.item, i.loggedIssue, i.repeatCount,
      i.inspectedBy, i.inspectionDate, i.inspectionTime, i.result,
      i.woRef, i.assignedTo, i.rectifiedBy, i.rectifiedDate, i.rectifiedTime,
      i.woStatus,
    ]);
  });
  XLSX.utils.book_append_sheet(wb, autoWidth(sheetFromRows(logs)), 'Status & Logs');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Lusail_PPM_Workbook_${stamp}.xlsx`);
}
