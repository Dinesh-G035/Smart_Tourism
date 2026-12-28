import React from 'react';
import { LEVEL, day, pct } from '../lib/crowd';

// Pick a day. Bar height = how full, on a fixed 0-120% scale.
const DayStrip = ({ days, value, onChange, events = [] }) => (
  <div role="group" aria-label="Choose a day" className="flex gap-1 overflow-x-auto pb-1">
    {days.map((f) => {
      const on = f.date === value, ev = events.find((e) => e.date === f.date);
      return (
        <button key={f.date} type="button" onClick={() => onChange(f.date)} aria-pressed={on} title={ev?.name}
          aria-label={`${day(f.date)}${f.level ? `, ${LEVEL[f.level].word}, ${pct(f)} percent` : ''}${ev ? `, ${ev.name}` : ''}`}
          className={`flex-1 min-w-[44px] rounded-xl px-1 pt-2 pb-1.5 text-center transition-colors ${on ? 'bg-slate-200' : 'hover:bg-slate-100'}`}>
          {f.level && <>
            <span className={`block text-[11px] font-bold tnum ${LEVEL[f.level].text}`}>{pct(f)}%</span>
            <span className="flex h-14 items-end justify-center my-1"><span className="w-3 rounded-full" style={{ height: `${Math.min(pct(f), 120) / 1.2}%`, minHeight: 4, background: LEVEL[f.level].css }} /></span>
          </>}
          <span className="block text-[11px] text-slate-500">{day(f.date, { weekday: 'short' })}</span>
          <span className="block text-sm font-bold text-slate-900 tnum">{day(f.date, { day: 'numeric' })}</span>
          <span className={`block mx-auto mt-0.5 w-1.5 h-1.5 rounded-full ${ev ? 'bg-moderate' : ''}`} />
        </button>
      );
    })}
  </div>
);
export default DayStrip;
