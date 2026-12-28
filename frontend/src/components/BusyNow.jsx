import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Hand } from 'lucide-react';
import { Help, Meter } from './ui';
import { LEVEL, useGet, when } from '../lib/crowd';
import { ago, whoSaid } from '../lib/tap';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hour = (slot) => { const h = (slot + 6) % 24; return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`; };   // BestTime days start at 6 am
const Tell = ({ id }) => <Link to={`/now/${id}`} className="btn shrink-0"><Hand className="w-4 h-4" />I am here now</Link>;

// A normal week, hour by hour. The dark bar is this hour; a second colour shows the live reading.
const Hours = ({ b }) => {
  const [d, setD] = useState(b.day);
  const [hot, setHot] = useState(null);
  const bars = b.week[d], today = d === b.day;
  const daytime = bars.map((v, i) => [v, i]).filter(([v, i]) => v > 0 && i >= 1 && i <= 14);       // 7 am to 8 pm
  const calm = daytime.length ? daytime.reduce((x, y) => (y[0] < x[0] ? y : x)) : null;
  const at = hot ?? (today ? b.slot : calm?.[1] ?? 6);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600 tnum" aria-live="polite"><b className="text-slate-900">{hour(at)}</b> usually {bars[at] ? `${bars[at]}%` : 'closed or empty'}{calm && hot == null && <> · <b className="text-low">quietest {hour(calm[1])}</b></>}</p>
        <div className="segs" role="group" aria-label="Day">{DAYS.map((t, i) => <button key={t} type="button" aria-pressed={i === d} onClick={() => setD(i)} className={`seg !px-2.5 !text-xs ${i === d ? 'seg-on' : ''}`}>{t}</button>)}</div>
      </div>
      <div key={d} className="flex items-end gap-[3px] h-32" onMouseLeave={() => setHot(null)}>{bars.map((v, i) => { const now = today && i === b.slot, best = calm?.[1] === i; return (
        <button key={i} type="button" tabIndex={-1} aria-label={`${hour(i)}: ${v}%`} onMouseEnter={() => setHot(i)} onClick={() => setHot(i)} className="relative flex-1 h-full flex items-end group">
          <span className={`tall w-full rounded-t-md rounded-b-sm transition-colors ${now ? 'bg-slate-900' : best ? 'bg-low' : 'bg-slate-300 group-hover:bg-slate-400'}`} style={{ height: `${Math.max(v, 2)}%`, animationDelay: `${i * 12}ms` }} />
          {now && b.live != null && <span className="absolute inset-x-0 bottom-0 rounded-t-md bg-brand-600/60 ring-2 ring-brand-600" style={{ height: `${Math.min(Math.max(b.live, 2), 100)}%` }} />}
        </button>); })}</div>
      <div className="flex justify-between text-[11px] text-slate-500 tnum" aria-hidden="true">{[0, 6, 12, 18].map((i) => <span key={i} className="flex-1">{hour(i)}</span>)}</div>
    </div>
  );
};

// People at the place first, then BestTime, then "not known". Never a guess.
const BusyNow = ({ id }) => {
  const { data } = useGet(`/destinations/${id}/busy`);
  if (!data) return <section className="card h-64" aria-label="Loading" />;
  const said = data.taps, b = data.busy;
  if (said) {
    return (
      <section className="card flex flex-col justify-between gap-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="h2">How busy is it now?</h2><p className={`mt-3 text-5xl sm:text-6xl font-extrabold tracking-tight ${LEVEL[said.level].text}`}>{LEVEL[said.level].word}</p><p className="mt-2 text-sm text-slate-600">{whoSaid(said)}, {ago(said.at)}</p></div><Tell id={id} /></div><Meter level={said.level} /></section>
    );
  }
  if (!b) {
    return (
      <section className="card flex flex-col sm:flex-row sm:items-center justify-between gap-5"><div><h2 className="h2">How busy is it now?</h2><p className="mt-1 text-slate-600">Not known yet. Are you there? Tell others.</p></div><Tell id={id} /></section>
    );
  }
  const isLive = b.live != null, gap = isLive ? b.live - b.usual : 0;
  const compare = Math.abs(gap) < 10 ? 'As busy as usual' : gap > 0 ? 'Busier than usual' : 'Quieter than usual';
  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="h2 flex items-center gap-1">{isLive ? 'Busy right now' : 'Usually at this hour'}<Help>100% is this place’s own busiest hour in a normal week. It is not a number of people. Measured at {b.venue}.</Help></h2>
        <p className="mt-2 flex items-baseline gap-3"><span className="text-5xl sm:text-6xl font-extrabold tracking-tight tnum text-slate-900">{isLive ? b.live : b.usual}%</span>{isLive && <span className="text-sm font-semibold text-slate-600">{compare}</span>}</p></div><Tell id={id} /></div>
      {b.week && <Hours b={b} />}
      <p className="text-xs text-slate-500">{isLive ? `${when(b.at)} · ` : 'No live reading at the moment · '}<a className="underline hover:text-slate-900" href="https://besttime.app" target="_blank" rel="noreferrer">BestTime</a></p>
    </section>
  );
};
export default BusyNow;
