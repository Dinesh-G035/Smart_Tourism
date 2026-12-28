import React, { useMemo, useState } from 'react';
import DISTRICTS from '../data/districts.json';
import { LEVEL, clip, live, pct } from '../lib/crowd';

// District borders: © OpenStreetMap contributors (ODbL), simplified. Same projection for borders and pins.
const px = (lon) => (lon - 76.1) * 98.2, py = (lat) => (13.65 - lat) * 100;
const W = 450, H = 590, X0 = -10, Y0 = -10;
const GREY = 'rgb(var(--slate-400))';

// Tap a district to zoom in. Sizes are divided by the zoom, so pins and lines stay the same on screen.
const TamilNaduMap = ({ places, date, selected, onSelect, dim, saved, district, onDistrict, counts }) => {
  const [hover, setHover] = useState('');
  const b = DISTRICTS[district]?.b;
  const k = b ? Math.min((W - 70) / (b[2] - b[0]), (H - 110) / (b[3] - b[1]), 7) : 1;
  const tx = b ? X0 + W / 2 - (k * (b[0] + b[2])) / 2 : 0, ty = b ? Y0 + H / 2 - (k * (b[1] + b[3])) / 2 : 0;
  const { pins, dots } = useMemo(() => {
    const pinned = (p) => p.now || p.forecast.length || saved.has(p._id);
    const put = [];
    places.filter(pinned).forEach((p) => {        // move pins apart when they would cover each other
      let x = px(p.longitude), y = py(p.latitude), n = 0;
      while (n < 40 && put.some((q) => Math.hypot(q.x - x, q.y - y) < 33 / k)) { n += 1; const a = n * 2.4, r = (10 + n * 3) / k; x = px(p.longitude) + Math.cos(a) * r; y = py(p.latitude) + Math.sin(a) * r; }
      const f = p.forecast.find((d) => d.date === date), now = live(p, f);
      put.push({ p, x, y, f, now, look: LEVEL[(now || f)?.level] });
    });
    return { pins: put, dots: places.filter((p) => !pinned(p)).map((p) => ({ p, x: px(p.longitude), y: py(p.latitude) })) };
  }, [places, date, saved, k]);
  const current = [...pins, ...dots].find((n) => n.p._id === selected);
  const label = (x, y, text) => { const w = text.length * 6.7 + 20; return <g transform={`translate(${x} ${y}) scale(${1 / k})`} pointerEvents="none"><rect x={-w / 2} y="0" width={w} height="26" rx="13" fill="#0f172a" /><text y="17.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{text}</text></g>; };
  return (
    <svg viewBox={`${X0} ${Y0} ${W} ${H}`} className="w-full max-h-[680px] rounded-2xl" role="group" aria-label="Map of Tamil Nadu with the crowd level at each place">
      <g style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})`, transition: 'transform .55s cubic-bezier(.2,.7,.3,1)' }}>
        <g aria-hidden="true">{Object.entries(DISTRICTS).map(([name, d]) => { const on = name === district, hot = name === hover; return (
          <path key={name} d={d.d} onClick={() => onDistrict(on ? '' : name)} onMouseEnter={() => setHover(name)} onMouseLeave={() => setHover('')} vectorEffect="non-scaling-stroke" strokeWidth="1.2" strokeLinejoin="round" stroke="rgb(var(--surface))"
            className="cursor-pointer" style={{ fill: on ? 'rgb(var(--brand-100))' : hot ? 'rgb(var(--brand-200))' : 'rgb(var(--land))', opacity: district && !on ? 0.45 : 1, transition: 'fill .2s, opacity .3s' }} />); })}</g>
        {/* dots repeat the list beside the map, which works with a keyboard */}
        <g aria-hidden="true">{dots.map(({ p, x, y }) => p._id !== selected && <g key={p._id} onClick={() => onSelect(p._id)} className="cursor-pointer" style={{ opacity: dim(p) ? 0.08 : 0.85 }} pointerEvents={dim(p) ? 'none' : undefined}><title>{p.name}</title><circle cx={x} cy={y} r={(district ? 12 : 5) / k} fill="transparent" /><circle cx={x} cy={y} r={(district ? 5 : 2.3) / k} fill={GREY} /></g>)}</g>
        {hover && hover !== district && !district && label(DISTRICTS[hover].c[0], DISTRICTS[hover].c[1] - 13 / k, `${hover} ${counts?.[hover] || 0}`)}
        {current && dots.includes(current) && <circle className="pop" cx={current.x} cy={current.y} r={8 / k} fill="rgb(var(--brand-600))" stroke="rgb(var(--surface))" strokeWidth={2.5 / k} />}
        {pins.map(({ p, x, y, f, now, look }) => {
          const on = p._id === selected, c = look?.css || GREY;
          return (
            <g key={p._id} role="button" tabIndex={dim(p) ? -1 : 0} aria-label={`${p.name}: ${look ? `${look.word}${now ? ' now' : ''}` : 'crowd not known'}`} aria-pressed={on} onClick={() => onSelect(p._id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(p._id))} className="cursor-pointer outline-none [&:focus-visible_.halo]:opacity-100" style={{ opacity: dim(p) ? 0.12 : 1, transition: 'opacity .2s' }}>
              <title>{p.name}</title>
              {now && !dim(p) && <circle className="beat" cx={x} cy={y} r={15 / k} fill={c} />}
              <circle className="halo" cx={x} cy={y} r={20.5 / k} fill="none" stroke={c} strokeWidth={2.5 / k} style={on ? undefined : { opacity: 0 }} />
              <circle cx={x} cy={y} r={16 / k} fill={c} stroke="rgb(var(--surface))" strokeWidth={2 / k} />
              <text x={x} y={y + 4 / k} textAnchor="middle" fontSize={11.5 / k} fontWeight="800" fill="rgb(var(--surface))">{now ? 'now' : pct(f) ?? '♥'}</text>
              {saved.has(p._id) && look && <path transform={`translate(${x + 7 / k} ${y - 21 / k}) scale(${0.6 / k})`} d="M12 21s-8-5-10-10a5.5 5.5 0 0 1 10-5 5.5 5.5 0 0 1 10 5c-2 5-10 10-10 10z" fill="rgb(var(--high))" stroke="rgb(var(--surface))" strokeWidth="2.5" />}
            </g>);
        })}
        {current && !hover && label(Math.min(Math.max(current.x, (X0 + 90 - tx) / k), (X0 + W - 90 - tx) / k), current.y + (pins.includes(current) ? 24 : 13) / k, clip(current.p.name, 26))}
      </g>
    </svg>
  );
};
export default TamilNaduMap;
