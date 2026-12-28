import React, { useEffect, useId, useState } from 'react';
import { AlertCircle, CheckCircle2, CircleDashed, HelpCircle, TriangleAlert, Users } from 'lucide-react';
import { LEVEL, live, pct } from '../lib/crowd';

const ICON = { low: CheckCircle2, moderate: Users, high: TriangleAlert };


export const Sample = (p) => !('show' in p) || p.show ? (
  <span title="Made-up numbers for the demo. Not real visitor data." className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">[Sample]</span>
) : null;

export const LevelChip = ({ f, showPct = true, className = '' }) => {
  if (!f?.level) return <span className={`inline-flex items-center gap-1 text-xs font-semibold text-slate-500 ${className}`}><CircleDashed className="w-3.5 h-3.5" />No forecast</span>;
  const Icon = ICON[f.level];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${LEVEL[f.level].text} ${className}`}>
      <Icon className="w-3.5 h-3.5" />{LEVEL[f.level].word}{showPct && <span className="tnum font-semibold">{pct(f)}%</span>}
    </span>
  );
};

// "Crowded now" when people at the place said so, otherwise the forecast.
export const PlaceChip = ({ p, f }) => {
  const n = live(p, f);
  if (!n) return <LevelChip f={f} />;
  const Icon = ICON[n.level];
  return <span className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${LEVEL[n.level].text}`}><Icon className="w-3.5 h-3.5" />{LEVEL[n.level].word} now</span>;
};

export const Help = ({ children }) => {
  const id = useId();
  return (
    <span className="relative inline-flex group align-middle">
      <button type="button" aria-label="More information" aria-describedby={id} className="p-1 text-slate-400 hover:text-slate-700"><HelpCircle className="w-4 h-4" /></button>
      <span id={id} role="tooltip" className="invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity absolute z-30 top-full right-0 w-60 p-3 rounded-xl bg-ink text-white text-xs font-normal leading-relaxed shadow-lg">{children}</span>
    </span>
  );
};

export const Note = ({ kind = 'error', children }) => children ? (
  <p role={kind === 'error' ? 'alert' : 'status'} className={`flex items-center gap-2 text-sm font-medium ${kind === 'error' ? 'text-high' : 'text-low'}`}>
    {kind === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}{children}
  </p>
) : null;

export const Loading = ({ h = 'h-64' }) => <div className={`${h} rounded-3xl bg-slate-100`} aria-label="Loading" />;

export const Segs = ({ options, value, onChange, label }) => (
  <div role="group" aria-label={label} className="segs">
    {options.map(([k, text, n]) => (
      <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`seg ${value === k ? 'seg-on' : ''}`}>
        {text}{n != null && <span className="ml-1.5 tnum opacity-80">{n}</span>}
      </button>
    ))}
  </div>
);

// Counts up once, then stays. The real number is there at once for screen readers and reduced motion.
export const Count = ({ n }) => {
  const [v, set] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? n : 0));
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { set(n); return undefined; }
    let id; const t0 = performance.now();
    const step = (t) => { const k = Math.min((t - t0) / 600, 1); set(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <><span aria-hidden="true">{v.toLocaleString('en-IN')}</span><span className="sr-only">{n.toLocaleString('en-IN')}</span></>;
};

// Three steps from calm to crowded, with the current one lit.
export const Meter = ({ level }) => (
  <div className="grid grid-cols-3 gap-2" role="img" aria-label={`${LEVEL[level].word}: ${Object.keys(LEVEL).indexOf(level) + 1} of 3`}>
    {Object.entries(LEVEL).map(([k, l], i) => { const Icon = ICON[k], on = k === level; return (
      <span key={k} className="block"><span className="block h-3 rounded-full bg-slate-100 overflow-hidden">{i <= Object.keys(LEVEL).indexOf(level) && <span className="block h-full rounded-full grow" style={{ background: LEVEL[level].css, animationDelay: `${i * 120}ms` }} />}</span>
        <span className={`mt-2 flex items-center gap-1 text-xs font-semibold ${on ? l.text : 'text-slate-500'}`}><Icon className="w-3.5 h-3.5" />{l.word}</span></span>); })}
  </div>
);
