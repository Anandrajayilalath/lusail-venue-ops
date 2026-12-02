import { useState } from 'react';
import { Search, ClipboardList, Check, X } from 'lucide-react';
import { Badge, Input, EmptyState } from '@/components/ui/Primitives';
import { statusClasses } from '@/utils/format';

function resultClasses(result) {
  if (result === 'Pass') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  if (result === 'Fail - Minor') return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
}

export function PpmExecutionLog({ inspections, onCloseWo }) {
  const [search, setSearch] = useState('');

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
          <table className="w-full text-xs min-w-[1500px]">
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
                <th className="px-3 py-2" />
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
                  <td className="px-3 py-2">
                    {i.woStatus === 'Open' && i.result !== 'Pass' ? (
                      <button
                        onClick={() => onCloseWo(i.id)}
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                        title="Mark WO closed / rectified"
                      >
                        <Check size={14} />
                      </button>
                    ) : (
                      <X size={14} className="text-slate-700" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
