// Multi-sheet Event & Procurement workbook export (.xlsx).
import * as XLSX from 'xlsx';

export function exportEventWorkbook({ tasks, requests }) {
  const wb = XLSX.utils.book_new();

  const sheet = (rows) => XLSX.utils.aoa_to_sheet(rows);

  // ---- Sheet 1: Planning Timeline ----
  const planning = [
    [
      'Task ID', 'Event', 'Task / Activity Description', 'Building / Location',
      'Scope', 'Priority', 'Lead Days', 'Prep Start Date', 'Event Date', 'Status',
      'Linked PR',
    ],
  ];
  tasks.forEach((t) => {
    const linked = requests.find((p) => p.taskId === t.id);
    planning.push([
      t.ref, t.event, t.description,
      [t.building, t.location].filter(Boolean).join(' · '),
      t.scope, t.priority, t.leadDays, t.prepStartDate, t.eventDate, t.status,
      linked ? linked.prNumber : '',
    ]);
  });
  XLSX.utils.book_append_sheet(wb, sheet(planning), 'Planning Timeline');

  // ---- Sheet 2: Procurement Requests ----
  const procurement = [
    [
      'PR Number', 'Request Date', 'Budget Event', 'Request Description',
      'Request Category', 'Status', 'Current Stage', 'Cost (QAR)', 'PO Ref',
      'Linked Task',
    ],
  ];
  requests.forEach((p) => {
    const linked = tasks.find((t) => t.id === p.taskId);
    procurement.push([
      p.prNumber, p.requestDate, p.event, p.description,
      p.category, p.status, p.stage, p.costQar, p.poRef,
      linked ? linked.ref : '',
    ]);
  });
  const totalRow = [
    '', '', '', '', '', '', 'Grand Total',
    requests.reduce((s, p) => s + (Number(p.costQar) || 0), 0), '', '',
  ];
  procurement.push(totalRow);
  XLSX.utils.book_append_sheet(wb, sheet(procurement), 'Procurement Requests');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Lusail_Event_Procurement_Workbook_${stamp}.xlsx`);
}
