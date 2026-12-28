import React, { useState } from 'react';
import { ArrowRight, Heart, Minus, Plus, X } from 'lucide-react';
import WherePicker from './WherePicker';
import { isoToday } from '../lib/crowd';
import { CROWDS, soon } from '../lib/trip';
import { CITIES, TYPES } from '../lib/types';

export const Stepper = ({ value, min, max, onChange, name }) => (
  <span className="flex items-center justify-between gap-1">
    <button type="button" aria-label={`Fewer ${name}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="step"><Minus className="w-4 h-4" /></button>
    <span className="font-bold tnum text-slate-900 text-base" aria-live="polite">{value}</span>
    <button type="button" aria-label={`More ${name}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="step"><Plus className="w-4 h-4" /></button>
  </span>
);

// The seven answers a trip is built from.
const TripForm = ({ start, places, onPlan, busy }) => {
  const [a, setA] = useState(start);
  const set = (k) => (v) => setA((x) => soon({ ...x, [k]: v }));
  const flip = (k) => set('likes')(a.likes.includes(k) ? a.likes.filter((x) => x !== k) : [...a.likes, k]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onPlan({ ...a, budget: +a.budget, skip: [] }); }} aria-label="Plan a trip" className="bg-surface rounded-[28px] p-3 sm:p-4 text-slate-900 space-y-3" style={{ boxShadow: '0 24px 60px -24px rgb(0 0 0 / .35)' }}>
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2 sm:gap-3">
        <label className="cell lg:col-span-3"><span className="cell-label">From</span><select value={a.from} onChange={(e) => set('from')(e.target.value)} className="cell-input -ml-1">{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></label>
        <div className="lg:col-span-4"><WherePicker value={a.to} onChange={(v) => setA((x) => ({ ...x, to: v, places: [], skip: [], pick: 0 }))} places={places} /></div>
        <label className="cell lg:col-span-3"><span className="cell-label">Leave on</span><input type="date" required min={isoToday()} value={a.date} onChange={(e) => set('date')(e.target.value)} className="cell-input" /></label>
        <label className="cell lg:col-span-2"><span className="cell-label">Leave at</span><input type="time" required value={a.time} onChange={(e) => set('time')(e.target.value)} className="cell-input" /></label>
        <div className="cell lg:col-span-2"><span className="cell-label">Days</span><Stepper name="days" value={a.days} min={1} max={7} onChange={set('days')} /></div>
        <label className="cell lg:col-span-3"><span className="cell-label">Budget per person</span><span className="flex items-center gap-1"><span className="font-bold text-slate-500">₹</span><input type="number" inputMode="numeric" required min="0" step="100" value={a.budget} onChange={(e) => set('budget')(e.target.value)} className="cell-input" /></span></label>
        <div className="cell col-span-2 lg:col-span-4"><span className="cell-label" id="crowd-label">Crowd</span><div role="group" aria-labelledby="crowd-label" className="grid grid-cols-[1fr_1.35fr_.8fr] gap-1">{CROWDS.map(([k, t, I]) => <button key={k} type="button" aria-pressed={a.crowd === k} onClick={() => set('crowd')(k)} className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${a.crowd === k ? 'bg-raised text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><I className="w-4 h-4 shrink-0" />{t}</button>)}</div></div>
        <button className="btn col-span-2 lg:col-span-3 !min-h-[56px] !text-base" disabled={busy}>{busy ? 'Finding…' : 'Find my trip'}{!busy && <ArrowRight className="w-5 h-5" />}</button>
      </div>
      <div className="flex items-center gap-1.5 overflow-x-auto no-bar px-1" role="group" aria-label="What you like">
        <Heart className="w-4 h-4 shrink-0 text-slate-500 mr-1" aria-hidden="true" />
        {Object.entries(TYPES).filter(([k]) => k !== 'Festivals/Events').map(([k, [I, t]]) => { const on = a.likes.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => flip(k)} className={`flex items-center gap-1.5 shrink-0 min-h-[40px] px-3 rounded-full text-sm font-semibold transition-colors ${on ? 'bg-brand-100 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}><I className="w-4 h-4" />{t}</button>; })}
        {a.places.length > 0 && <button type="button" onClick={() => set('places')([])} className="ml-auto flex items-center gap-1.5 shrink-0 min-h-[40px] px-3 rounded-full bg-brand-100 text-brand-700 text-sm font-semibold">With {a.places.length} chosen {a.places.length > 1 ? 'places' : 'place'}<X className="w-4 h-4" aria-label="Remove" /></button>}
      </div>
    </form>
  );
};
export default TripForm;
