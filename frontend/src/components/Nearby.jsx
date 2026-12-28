import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, MapPin, Plus } from 'lucide-react';
import Photo from './Photo';
import { Segs } from './ui';
import { CrowdChip } from './TripResult';
import { span } from '../lib/trip';

const SORTS = [['best', 'Best'], ['calm', 'Calmest'], ['close', 'Nearest']];
const ORDER = { best: (a, b) => b.score - a.score, calm: (a, b) => a.share - b.share || b.score - a.score, close: (a, b) => a.km - b.km };

// Other places close to the route, so a visitor can add what they would enjoy.
const Nearby = ({ places, onAdd }) => {
  const [sort, setSort] = useState('best'), [all, setAll] = useState(false);
  const rows = [...places].sort(ORDER[sort]), shown = all ? rows : rows.slice(0, 8);
  return (
    <section className="space-y-4 print:hidden" aria-label="Near your route">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Near your route</h2><Segs label="Sort nearby places" value={sort} onChange={setSort} options={SORTS} /></div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{shown.map((p) => (
        <li key={p.id} className="lift bg-surface rounded-3xl p-3 flex sm:block items-center gap-3" style={{ boxShadow: 'var(--shadow)' }}>
          <Link to={`/destinations/${p.id}`} aria-label={p.name} className="block shrink-0 w-24 h-24 sm:w-full sm:h-36 rounded-2xl overflow-hidden"><Photo p={p} className="w-full h-full" /></Link>
          <div className="min-w-0 flex-1 flex items-end justify-between gap-2 sm:mt-3 sm:px-1"><div className="min-w-0 space-y-1">
            <p className="font-bold text-slate-900 truncate" title={p.name}>{p.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-slate-600 tnum min-w-0" title={`${p.km} km from ${p.from}`}><MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{p.km < 10 ? p.km : Math.round(p.km)} km from {p.from}</span></p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5"><CrowdChip c={p.crowd} /><span className="flex items-center gap-1 text-xs text-slate-600 tnum" title="Extra time on the road"><Car className="w-3.5 h-3.5" />+{span(p.more)}</span></p></div>
            <button type="button" onClick={() => onAdd(p)} aria-label={`Add ${p.name}`} title="Add to the trip" className="btn-2 !px-3 shrink-0"><Plus className="w-4 h-4" /></button></div>
        </li>))}</ul>
      {rows.length > 8 && <button type="button" className="btn-2" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </section>
  );
};
export default Nearby;
