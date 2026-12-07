import { useState } from 'react';
import { Search, ClipboardList, Check, Pencil, Trash2 } from 'lucide-react';
import { Badge, Input, Select, Button, Field, Modal, EmptyState } from '@/components/ui/Primitives';
import { statusClasses } from '@/utils/format';

function resultClasses(result) {
  if (result === 'Pass') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  if (result === 'Fail - Minor') return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
}

export function PpmExecutionLog({ inspections, onCloseWo, onUpdateInspection, onDeleteInspection }) {
  const [search, setSearch] = useState('');
  const [editItem, setEditItem] = useState(null);

  const filtered = inspections.filter((i) => {
    const q = search.toLowerCase();
    return (
      !q ||
      [i.building, i.location, i.locationNo, i.room, i.item, i.loggedIssue, i.inspectedBy, i.woRef, i.result]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative min-w-[220px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs by item, issue, WO #, technician…"
            className="pl-8 text-xs py-1.5"
          />
        </div>
        <span className="text-xs text-slate-500">{inspections.length} log entries</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={inspections.length === 0 ? 'No inspections logged yet' : 'No matching log entries'}
          subtitle="Use “Log” on a roadmap row to record an inspection result."
        />
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-xs min-w-[1550px]">
            <thead className="bg-slate-900/90 text-slate-400">
              <tr className="text-left">
                <th className="px-3 py-2 font-medium">SL</th>
                <th className="px-3 py-2 font-medium">Building</th>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">No.</th>
                <th className="px-3 py-2 font-medium">Room / Area</th>
                <th className="px-3 py-2 font-medium">Item / Machinery</th>
                <th className="px-3 py-2 font-medium">Logged Issue</th>
                <th className="px-3 py-2 font-medium">Rep.</th>
                <th className="px-3 py-2 font-medium">Inspected By</th>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Time</th>
                <th className="px-3 py-2 font-medium">Result</th>
                <th className="px-3 py-2 font-medium">Certificate / WO #</th>
                <th className="px-3 py-2 font-medium">Assigned To</th>
                <th className="px-3 py-2 font-medium">Rectified By</th>
                <th className="px-3 py-2 font-medium">Rectified</th>
                <th className="px-3 py-2 font-medium">WO Status</th>
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((i, idx) => (
                <tr key={i.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                  <td className="px-3 py-2 text-slate-200">{i.building}</td>
                  <td className="px-3 py-2 text-slate-300">{i.location}</td>
                  <td className="px-3 py-2 text-slate-400">{i.locationNo}</td>
                  <td className="px-3 py-2 text-slate-400">{i.room}</td>
                  <td className="px-3 py-2 text-slate-200">{i.item}</td>
                  <td className="px-3 py-2 text-slate-300 max-w-[160px] truncate" title={i.loggedIssue}>
                    {i.loggedIssue}
                  </td>
                  <td className="px-3 py-2">
                    {i.repeatCount > 1 ? (
                      <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/40">
                        {i.repeatCount}x
                      </Badge>
                    ) : (
                      <span className="text-slate-500">{i.repeatCount}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-400">{i.inspectedBy}</td>
                  <td className="px-3 py-2 text-slate-400">{i.inspectionDate}</td>
                  <td className="px-3 py-2 text-slate-400">{i.inspectionTime}</td>
                  <td className="px-3 py-2">
                    <Badge className={resultClasses(i.result)}>{i.result}</Badge>
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-300">{i.woRef}</td>
                  <td className="px-3 py-2 text-slate-400">{i.assignedTo}</td>
                  <td className="px-3 py-2 text-slate-400">{i.rectifiedBy}</td>
                  <td className="px-3 py-2 text-slate-400">
                    {i.rectifiedDate}
                    {i.rectifiedTime ? ` ${i.rectifiedTime}` : ''}
                  </td>
                  <td className="px-3 py-2">
                    <Badge className={i.woStatus === 'Closed' ? statusClasses('Resolved') : statusClasses('Open')}>
                      {i.woStatus}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {i.woStatus === 'Open' && i.result !== 'Pass' && onCloseWo && (
                        <button
                          onClick={() => onCloseWo(i.id)}
                          className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                          title="Mark WO closed / rectified"
                        >
                          <Check size={14} />
                        </button>
                      )}
                      {onUpdateInspection && (
                        <button
                          onClick={() => setEditItem(i)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-sky-500/10"
                          title="Edit log entry"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                      {onDeleteInspection && (
                        <button
                          onClick={() => {
                            if (confirm(`Delete log entry for ${i.building} — ${i.item}?`)) {
                              onDeleteInspection(i.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Delete log entry"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editItem && (
        <EditInspectionModal
          entry={editItem}
          onClose={() => setEditItem(null)}
          onSave={async (patch) => {
            await onUpdateInspection(editItem.id, patch);
            setEditItem(null);
          }}
        />
      )}
    </div>
  );
}

function EditInspectionModal({ entry, onClose, onSave }) {
  const [form, setForm] = useState({
    loggedIssue: entry.loggedIssue || '',
    inspectedBy: entry.inspectedBy || '',
    inspectionDate: entry.inspectionDate || '',
    result: entry.result || 'Pass',
    woRef: entry.woRef || '',
    assignedTo: entry.assignedTo || '',
    rectifiedBy: entry.rectifiedBy || '',
    rectifiedDate: entry.rectifiedDate || '',
    woStatus: entry.woStatus || 'Closed',
  });
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit Inspection Log — ${entry.building}`}
      subtitle={`${entry.location} · ${entry.item}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <Field label="Logged Issue">
          <Input value={form.loggedIssue} onChange={(e) => set('loggedIssue', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Inspected By">
            <Input value={form.inspectedBy} onChange={(e) => set('inspectedBy', e.target.value)} />
          </Field>
          <Field label="Inspection Date">
            <Input
              type="date"
              value={form.inspectionDate}
              onChange={(e) => set('inspectionDate', e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Result">
            <Select value={form.result} onChange={(e) => set('result', e.target.value)}>
              <option value="Pass">Pass</option>
              <option value="Fail - Minor">Fail - Minor</option>
              <option value="Fail - Critical">Fail - Critical</option>
              <option value="Fail - Major">Fail - Major</option>
            </Select>
          </Field>
          <Field label="WO Status">
            <Select value={form.woStatus} onChange={(e) => set('woStatus', e.target.value)}>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </Select>
          </Field>
          <Field label="Certificate / WO #">
            <Input value={form.woRef} onChange={(e) => set('woRef', e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Assigned To">
            <Input value={form.assignedTo} onChange={(e) => set('assignedTo', e.target.value)} />
          </Field>
          <Field label="Rectified By">
            <Input value={form.rectifiedBy} onChange={(e) => set('rectifiedBy', e.target.value)} />
          </Field>
          <Field label="Rectified Date">
            <Input
              type="date"
              value={form.rectifiedDate}
              onChange={(e) => set('rectifiedDate', e.target.value)}
            />
          </Field>
        </div>
        <div className="flex gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="flex-1">
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
