import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Shared monthly calendar: renders cells with chips for event tasks, PPM
// frequencies and assigned technicians.
export function CalendarView({ items, getItemDate, renderItem, initialMonth }) {
  const now = new Date();
  const [year, setYear] = useState(initialMonth?.getFullYear?.() || now.getFullYear());
  const [month, setMonth] = useState(initialMonth?.getMonth?.() || now.getMonth());

  const byDate = useMemo(() => {
    const map = {};
    items.forEach((item) => {
      const key = getItemDate(item);
      if (!key) return;
      (map[key] = map[key] || []).push(item);
    });
    return map;
  }, [items, getItemDate]);

  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  const prev = () => {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); } else setMonth((m) => m - 1);
  };
  const next = () => {
    if (month === 11) { setMonth(0); setYear((y) => y + 1); } else setMonth((m) => m + 1);
  };
  const jumpToday = () => { setYear(now.getFullYear()); setMonth(now.getMonth()); };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <button onClick={prev} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800">
          <ChevronLeft size={16} />
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-100">
            {MONTH_NAMES[month]} {year}
          </p>
          <button onClick={jumpToday} className="text-[10px] text-sky-400 hover:text-sky-300">
            jump to today
          </button>
        </div>
        <button onClick={next} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800">
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="grid grid-cols-7 border-t border-slate-800/60">
        {DOW.map((d) => (
          <div key={d} className="px-1 py-1.5 text-center text-[10px] font-medium text-slate-500 border-b border-slate-800/60">
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`e${i}`} className="min-h-[92px] border-b border-r border-slate-800/40" />;
          const key = dateKey(date);
          const dayItems = byDate[key] || [];
          const isToday = key === dateKey(now);
          return (
            <div
              key={key}
              className={`min-h-[92px] border-b border-r border-slate-800/40 p-1 flex flex-col gap-1 ${
                isToday ? 'bg-sky-500/5' : ''
              }`}
            >
              <span className={`text-[10px] ${isToday ? 'text-sky-300 font-bold' : 'text-slate-500'}`}>
                {date.getDate()}
              </span>
              <div className="flex flex-col gap-0.5 overflow-y-auto max-h-[76px]">
                {dayItems.map((item) => renderItem(item, key))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ListCalendarToggle({ view, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900/70 p-0.5">
      {['list', 'calendar'].map((v) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`px-3 py-1 rounded-md text-xs font-medium transition ${
            view === v ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {v === 'list' ? 'List View' : 'Calendar View'}
        </button>
      ))}
    </div>
  );
}
