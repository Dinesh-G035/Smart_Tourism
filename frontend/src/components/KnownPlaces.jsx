import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Help } from './ui';
import { num } from '../lib/crowd';

const KINDS = [['now', 'Live answer', 'rgb(var(--slate-900))'], ['daily', 'Daily forecast', 'rgb(var(--brand-600))'], ['yearly', 'Yearly totals only', 'rgb(var(--brand-600) / .5)'], ['none', 'Nothing yet', 'rgb(var(--slate-200))']];

// One dot per place, coloured by the best crowd data we hold for it. The grey is the work left to do.
const KnownPlaces = ({ places, yearly }) => {
  const [kind, setKind] = useState('');
  const [hot, setHot] = useState(null);
  const groups = useMemo(() => {
    const y = new Set(yearly), g = { now: [], daily: [], yearly: [], none: [] };
    places.forEach((p) => g[p.now ? 'now' : p.forecast.length ? 'daily' : y.has(p._id) ? 'yearly' : 'none'].push(p));
    return g;
  }, [places, yearly]);
  const all = KINDS.flatMap(([k, , c]) => groups[k].map((p) => [p, k, c]));
  const cols = 47, rows = Math.ceil(all.length / cols);
  const list = kind && kind !== 'none' ? groups[kind] : [];
  return (
    <section className="card space-y-5">
      <div className="flex items-center justify-between gap-3"><h2 className="h2">What do we know about our {num(places.length)} places?</h2><Help>Each dot is one place, shown once, by the best data we have. A live answer lasts two hours. A forecast needs daily visitor counts.</Help></div>
      <div className="flex flex-wrap gap-2">{KINDS.filter(([k]) => groups[k].length).map(([k, t, c]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)} className={`min-h-[44px] flex items-center gap-2 px-4 rounded-full text-sm font-semibold transition-colors ${kind === k ? 'bg-slate-900 text-surface' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}><span className="w-3 h-3 rounded-full" style={{ background: c }} />{t}<span className="tnum opacity-75">{num(groups[k].length)}</span></button>)}</div>
      <div className="relative">
        <svg viewBox={`0 0 ${cols * 10} ${rows * 10}`} className="w-full fade" role="img" aria-label={KINDS.map(([k, t]) => `${t}: ${groups[k].length}`).join(', ')} onMouseLeave={() => setHot(null)}>
          {all.map(([p, k, c], i) => <Link key={p._id} to={`/destinations/${p._id}`} tabIndex={-1} aria-hidden="true"><g onMouseEnter={() => setHot([p, i])} style={{ opacity: kind && kind !== k ? 0.15 : 1, transition: 'opacity .2s' }}><rect x={(i % cols) * 10} y={Math.floor(i / cols) * 10} width="10" height="10" fill="transparent" /><circle cx={(i % cols) * 10 + 5} cy={Math.floor(i / cols) * 10 + 5} r={hot?.[1] === i ? 4.6 : 3.4} fill={c} /></g></Link>)}
        </svg>
        {hot && <span className="absolute z-10 pointer-events-none px-3 py-1.5 rounded-full bg-ink text-white text-xs font-semibold whitespace-nowrap -translate-x-1/2 -translate-y-full" style={{ left: `clamp(100px, ${((hot[1] % cols) + 0.5) * (100 / cols)}%, calc(100% - 100px))`, top: `calc(${(Math.floor(hot[1] / cols) * 100) / rows}% - 6px)` }}>{hot[0].name}</span>}
      </div>
      {list.length > 0 && <div className="flex flex-wrap gap-2 rise">{list.slice(0, 40).map((p) => <Link key={p._id} to={`/destinations/${p._id}`} className="inline-flex items-center min-h-[40px] px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700">{p.name}</Link>)}</div>}
      <div className="flex flex-wrap gap-2"><Link className="btn" to="/admin/data">Add visitor data</Link><Link className="btn-2" to="/admin/reports?tab=taps">Get live answers</Link></div>
    </section>
  );
};
export default KnownPlaces;
