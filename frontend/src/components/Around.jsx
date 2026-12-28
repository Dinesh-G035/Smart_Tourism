import React from 'react';
import { House } from 'lucide-react';
import Photo from './Photo';
import { rupees } from '../lib/crowd';
import { span } from '../lib/trip';

const RAD = Math.PI / 180, turn = (d) => ((d % 360) + 360) % 360;
const bearing = ([a, b], p) => turn(Math.atan2((p.longitude - b) * Math.cos(a * RAD), p.latitude - a) / RAD);

// Your city in the middle. Each trip sits as far out as the journey is long, roughly in its real direction.
// Trips are spread evenly around the circle so photos never cover each other.
const spots = (home, options) => {
  const n = options.length, sorted = options.map((o) => ({ o, b: bearing(home, o) })).sort((x, y) => x.b - y.b);
  const off = sorted.map((s, i) => (s.b - (i * 360) / n) * RAD);
  const start = Math.atan2(off.reduce((t, x) => t + Math.sin(x), 0), off.reduce((t, x) => t + Math.cos(x), 0)) / RAD;
  return sorted.map(({ o }, i) => ({ o, a: (start + (i * 360) / n) * RAD }));
};
const NEAR = .5;                                                  // where the first minute of road starts, so photos clear the city

const Around = ({ city, home, options, best, at, onPick, fits, busy }) => {
  const far = Math.max(60, ...options.map((o) => o.minutes));
  const r = (m) => NEAR + (1 - NEAR) * (m / far);
  const xy = (m, a) => [50 + 39 * r(m) * Math.sin(a), 48 - 38 * r(m) * Math.cos(a)];
  const step = far > 480 ? 4 : far > 240 ? 2 : 1;
  const rings = Array.from({ length: Math.floor(far / 60 / step) }, (_, i) => (i + 1) * step);
  const put = spots(home, options);
  // photos next to each other are nudged apart until they are clear on a phone and on a wide screen
  const hit = (p, q) => { const [x, y] = xy(p.o.minutes, p.a), [u, v] = xy(q.o.minutes, q.a); return [[3.5, 4.5, 74, 92], [6, 5.3, 108, 130]].some(([w, h, a, b]) => Math.abs(x - u) * w < a && Math.abs(y - v) * h < b); };
  for (let k = 0, moved = put.length > 1; k < 60 && moved; k += 1) { moved = false; put.forEach((p, i) => { const q = put[(i + 1) % put.length]; if (hit(p, q)) { p.a -= .02; q.a += .02; moved = true; } }); }
  // ring labels go in the gap that is clearest of photos, measured at phone size
  const room = (a) => Math.min(...rings.flatMap((h) => put.map((p) => { const [x, y] = xy(h * 60, a), [u, v] = xy(p.o.minutes, p.a); return Math.hypot((x - u) * 3.5, (y - v - 3) * 4.5); })));
  const gap = put.map((p, i) => { const next = put[(i + 1) % put.length].a; return p.a + ((((next - p.a) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI) / 2; }).reduce((m, a) => (room(a) > room(m) ? a : m), 0);
  return (
    <div className={`relative w-full h-[450px] sm:h-[530px] transition-opacity duration-300 ${busy ? 'opacity-50' : ''}`} role="group" aria-label={`Trips from ${city}, placed by travel time`} aria-busy={busy}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
        {[...rings].reverse().map((h) => <ellipse key={h} cx="50" cy="48" rx={39 * r(h * 60)} ry={38 * r(h * 60)} fill="rgb(var(--brand-600))" fillOpacity=".045" stroke="rgb(var(--brand-600))" strokeOpacity=".22" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />)}
        {put.map(({ o, a }) => { const [x, y] = xy(o.minutes, a), on = o.seed === at; return <line key={o.seed} x1="50" y1="48" x2={x} y2={y} stroke={on ? 'rgb(var(--brand-600))' : 'rgb(var(--slate-300))'} strokeWidth={on ? 3 : 1.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" className="fade" style={{ opacity: fits(o) ? 1 : .35 }} />; })}
      </svg>
      {rings.map((h) => { const [x, y] = xy(h * 60, gap); return <span key={h} aria-hidden="true" className="absolute z-[15] -translate-x-1/2 -translate-y-1/2 px-1.5 rounded-full bg-surface text-[11px] font-bold text-slate-500 tnum" style={{ left: `${x}%`, top: `${y}%` }}>{h} h</span>; })}
      <span className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] sm:w-24 sm:h-24 rounded-full bg-action text-white grid place-content-center justify-items-center gap-0.5 shadow-lg"><House className="w-5 h-5" /><span className="text-[11px] sm:text-xs font-bold leading-tight text-center px-1">{city}</span></span>
      {put.map(({ o, a }, i) => {
        const [x, y] = xy(o.minutes, a), on = o.seed === at, ok = fits(o), cover = o.stops.find((s) => s.id === o.cover);
        return (
          <button key={o.seed} type="button" aria-pressed={on} onClick={() => onPick(o.seed)} aria-label={`${o.title}, ${rupees(o.price)}, ${span(o.minutes)} away${ok ? '' : ', over your budget'}${o.seed === best ? ', best match' : ''}`}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-[left,top,opacity] duration-500 ${on ? 'z-20' : 'z-10 hover:z-20'} ${ok ? '' : 'opacity-60 grayscale'}`} style={{ left: `${x}%`, top: `${y}%` }}>
            <span className="pop flex flex-col items-center" style={{ animationDelay: `${i * 55}ms` }}>
              <span className={`relative block rounded-full transition-transform duration-300 group-hover:scale-105 w-[62px] h-[62px] sm:w-[92px] sm:h-[92px] ${on ? 'scale-110 ring-4 ring-brand-600' : 'ring-4 ring-surface'}`}><Photo p={cover} eager className="w-full h-full rounded-full shadow-lg" icon="w-7 h-7" /></span>
              <span className={`relative -mt-3 px-2 rounded-full text-[11px] sm:text-xs leading-5 font-extrabold tnum shadow ${on ? 'bg-action text-white' : 'bg-raised text-slate-900'}`}>{rupees(o.price)}</span>
              <span className="mt-0.5 px-1 rounded text-[11px] sm:text-[13px] font-bold text-slate-900 leading-tight whitespace-nowrap">{o.title}</span>
            </span>
          </button>);
      })}
    </div>
  );
};
export default Around;
