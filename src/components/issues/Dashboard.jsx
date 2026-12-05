import { ClipboardList, Clock3, Activity, CheckCircle2 } from 'lucide-react';

export function Dashboard({ issues }) {
  const total = issues.length;
  const completed = issues.filter(
    (i) => i.status === 'Verified & Closed' || i.status === 'Resolved' || i.status === 'Closed'
  ).length;
  const pending = total - completed;
  const ongoing = issues.filter((i) => i.status === 'In Progress').length;

  const cards = [
    {
      label: 'Total Issues',
      value: total,
      icon: ClipboardList,
      tone: 'sky',
    },
    {
      label: 'Pending / Not Closed',
      value: pending,
      icon: Clock3,
      tone: 'amber',
    },
    {
      label: 'Ongoing',
      value: ongoing,
      icon: Activity,
      tone: 'cyan',
    },
    {
      label: 'Completed / Closed',
      value: completed,
      icon: CheckCircle2,
      tone: 'emerald',
    },
  ];

  const toneMap = {
    sky: 'from-sky-500/20 to-sky-500/5 text-sky-300 border-sky-500/30',
    rose: 'from-rose-500/20 to-rose-500/5 text-rose-300 border-rose-500/30',
    amber:
      'from-amber-500/20 to-amber-500/5 text-amber-300 border-amber-500/30',
    cyan: 'from-cyan-500/20 to-cyan-500/5 text-cyan-300 border-cyan-500/30',
    emerald:
      'from-emerald-500/20 to-emerald-500/5 text-emerald-300 border-emerald-500/30',
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className={`relative overflow-hidden rounded-xl border bg-gradient-to-br p-3.5 ${toneMap[c.tone]} ${
              c.alert ? 'ring-1 ring-rose-500/40 animate-[pulse_.3s_ease]' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <Icon size={18} className="opacity-80" />
              <span className="text-2xl font-bold tabular-nums">{c.value}</span>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-slate-300 leading-tight">
              {c.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
