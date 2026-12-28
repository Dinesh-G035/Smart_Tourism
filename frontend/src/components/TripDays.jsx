import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Clock, TriangleAlert } from 'lucide-react';
import Photo from './Photo';
import { CrowdChip } from './TripResult';
import { LEVEL, clip, day } from '../lib/crowd';
import { clock } from '../lib/trip';

const Ring = ({ s }) => {
  const c = 2 * Math.PI * 46, p = Math.min(s.crowd.share * 100, 100);
  return (
    <span className="relative block w-24 h-24 shrink-0">
      <span className="absolute inset-2 w-20 h-20 rounded-full overflow-hidden ring-4 ring-surface"><Photo p={s} eager className="w-full h-full" icon="w-7 h-7" /></span>
      <svg viewBox="0 0 96 96" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="48" cy="48" r="46" fill="none" stroke="rgb(var(--slate-200))" strokeWidth="4" /><circle cx="48" cy="48" r="46" fill="none" stroke={LEVEL[s.crowd.level].css} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(c * p) / 100} ${c}`} /></svg>
    </span>
  );
};

// A trip as a trail: one ring per stop, filled to how full the place will be. Problem stops offer one swap.
const TripDays = ({ days, onSwap }) => (
  <ol className="relative grid gap-6 lg:grid-flow-col lg:auto-cols-fr">
    {days.length > 1 && <span aria-hidden="true" className="absolute bg-slate-200 left-[47px] top-10 bottom-10 w-1 lg:left-10 lg:right-[var(--last)] lg:top-[78px] lg:bottom-auto lg:w-auto lg:h-1 rounded-full" style={{ '--last': `calc((100% - ${(days.length - 1) * 24}px) / ${days.length} - 48px)` }} />}
    {days.map((d) => (
      <li key={d.date} className="relative min-w-0"><p className="text-sm font-bold text-slate-900 mb-2 lg:h-6 pl-28 lg:pl-0">{day(d.date)}</p>
        <div className="space-y-4">{d.stops.length ? d.stops.map((s) => (
          <div key={s.id} className="flex lg:block items-center gap-4">
            <Ring s={s} />
            <div className="lg:mt-2 min-w-0 space-y-0.5">
              <Link to={`/destinations/${s.id}?date=${d.date}`} className="block text-sm font-bold text-slate-900 hover:underline" title={s.name}>{clip(s.name)}</Link>
              {s.start != null && <span className="flex items-center gap-1 text-xs text-slate-500 tnum" title={s.opening}><Clock className="w-3.5 h-3.5" />{clock(s.start)}{!s.hours_known && ', check hours'}</span>}
              {s.problem && s.problem !== 'Crowded' ? <span className="flex items-center gap-1 text-xs font-bold text-high"><TriangleAlert className="w-3.5 h-3.5" />{s.problem}</span> : <CrowdChip c={s.crowd} />}
              {s.swap && <button type="button" onClick={() => onSwap(s, d.date)} title={`${s.swap.why}, ${s.swap.km} km away`} className="print:hidden !mt-2 flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 text-left"><ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />{clip(s.swap.name, 24)}<CrowdChip c={s.swap.crowd} /></button>}
            </div>
          </div>))
          : <span className="flex w-24 h-24 rounded-full bg-slate-100 items-center justify-center text-xs font-semibold text-slate-500">Free day</span>}</div></li>))}
  </ol>
);
export default TripDays;
