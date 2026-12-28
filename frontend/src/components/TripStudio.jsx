import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Clock, MapPin, TriangleAlert, X } from 'lucide-react';
import Around from './Around';
import Photo from './Photo';
import WherePicker from './WherePicker';
import { CrowdChip } from './TripResult';
import api from '../services/api';
import { errorText, isoToday, rupees } from '../lib/crowd';
import { CROWDS, past, soon, span } from '../lib/trip';
import { CITIES, TYPES } from '../lib/types';
import { Note } from './ui';

const TASTE = { Temples: 'meenakshi', 'Hill Stations': 'nilgiri-railway', Beaches: 'marina', Nature: 'hogenakkal', 'Historical Places': 'mahabalipuram', Wildlife: 'mudumalai', 'Cultural Places': 'chettinad' };
const MOST = 15000;
// People drawn in a small square: a few, some, many
const DOTS = { quiet: [[24, 30], [58, 18], [80, 38]], some: [[12, 32], [28, 16], [44, 34], [58, 14], [72, 32], [88, 18]], any: [[8, 14], [8, 36], [22, 25], [35, 12], [36, 38], [50, 25], [64, 12], [64, 38], [78, 25], [92, 14], [92, 36]] };
const People = ({ k }) => <svg viewBox="0 0 100 50" className="w-full h-9" aria-hidden="true">{DOTS[k].map(([x, y]) => <g key={`${x}-${y}`} fill="currentColor"><circle cx={x} cy={y - 5} r="3.4" /><path d={`M${x - 5.5} ${y + 8}a5.5 7 0 0 1 11 0z`} /></g>)}</svg>;

const Ask = ({ title, side, children }) => <div className="space-y-2.5"><div className="flex items-baseline justify-between gap-3"><h2 className="text-sm font-bold text-slate-900">{title}</h2>{side}</div>{children}</div>;

// Answers on one side, the trips they lead to on the other. Every answer changes the picture at once.
const TripStudio = ({ start, places, onPlan }) => {
  const [a, setA] = useState(start);
  const [got, setGot] = useState(null);
  const [busy, setBusy] = useState(true);
  const [msg, setMsg] = useState('');
  const [chosen, setChosen] = useState(start.pick || 0);
  const turn = useRef(0);
  const set = (k, v) => setA((x) => soon({ ...x, [k]: v }));
  const flip = (k) => set('likes', a.likes.includes(k) ? a.likes.filter((x) => x !== k) : [...a.likes, k]);
  const usable = a.date && !past(a.date) && a.time;
  const { budget, pick, ...rest } = a, asked = JSON.stringify(rest);
  useEffect(() => {                                            // the budget is not sent: it only lights trips up or down
    if (!usable) return undefined;
    const mine = ++turn.current;
    setBusy(true);
    const wait = setTimeout(() => api.post('/planner/around', { ...rest, budget: 0 }).then((r) => { if (mine === turn.current) { setGot(r.data); setMsg(''); } }).catch((e) => { if (mine === turn.current) { setGot(null); setMsg(errorText(e)); } }).finally(() => mine === turn.current && setBusy(false)), got ? 300 : 0);
    return () => clearTimeout(wait);
  }, [asked]);                                                 // eslint-disable-line react-hooks/exhaustive-deps
  const options = got?.options || [], fits = (o) => o.price <= +a.budget;
  const cheap = [...options].sort((x, y) => x.price - y.price)[0];
  const best = options.find(fits), trip = options.find((o) => o.seed === chosen) || best || cheap;
  const n = options.filter(fits).length;
  const go = () => trip && onPlan({ ...a, budget: +a.budget, skip: [], pick: trip.seed });
  const to = a.to.startsWith('place:') ? places.find((p) => p._id === a.to.slice(6))?.name || 'This place' : a.to || 'This trip';
  const tile = (on) => (on ? 'bg-brand-100 text-brand-700 ring-2 ring-brand-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200');
  return (
    <div className="pb-20 md:pb-0 grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)] gap-6 items-start">
      <form aria-label="Plan a trip" onSubmit={(e) => { e.preventDefault(); go(); }} className="card !p-5 sm:!p-6 space-y-6">
        <div className="grid gap-2">
          <label className="cell"><span className="cell-label">From</span><select value={a.from} onChange={(e) => set('from', e.target.value)} className="cell-input -ml-1">{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></label>
          <WherePicker value={a.to} onChange={(v) => { setA((x) => ({ ...x, to: v, places: [], skip: [], pick: 0 })); setChosen(0); }} places={places} />
          <div className="grid grid-cols-[1.25fr_1fr] gap-2">
            <label className="cell"><span className="cell-label flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />Leave on</span><input type="date" required min={isoToday()} value={a.date} onChange={(e) => set('date', e.target.value)} className="cell-input" /></label>
            <label className="cell"><span className="cell-label flex items-center gap-1"><Clock className="w-3.5 h-3.5" />Leave at</span><input type="time" required value={a.time} onChange={(e) => set('time', e.target.value)} className="cell-input" /></label>
          </div>
        </div>
        <Ask title="How many days?"><div role="group" aria-label="Days" className="grid grid-cols-7 gap-1.5">{[1, 2, 3, 4, 5, 6, 7].map((d) => <button key={d} type="button" aria-pressed={a.days === d} aria-label={`${d} ${d > 1 ? 'days' : 'day'}`} onClick={() => set('days', d)} className={`h-11 rounded-2xl font-extrabold tnum transition-colors ${a.days === d ? 'bg-brand-600 text-surface' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{d}</button>)}</div></Ask>
        <Ask title="Budget per person" side={<span className="flex items-center text-2xl font-extrabold tracking-tight text-slate-900"><span>₹</span><input type="number" inputMode="numeric" aria-label="Budget per person" min="0" step="100" required value={a.budget} onChange={(e) => set('budget', e.target.value)} className="no-spin min-h-[40px] outline-none !bg-transparent rounded-lg tnum" style={{ width: `${Math.max(String(a.budget).length, 1) + .6}ch` }} /></span>}>
          <input type="range" aria-label="Move the budget" min="500" max={MOST} step="100" value={Math.min(+a.budget || 0, MOST)} onChange={(e) => set('budget', +e.target.value)} className="block w-full h-10 accent-[#047857] cursor-pointer" />
          <p className={`!mt-0 text-xs font-semibold tnum ${options.length && !n ? 'text-high' : 'text-slate-600'}`} role="status">{options.length ? `${n} of ${options.length} ${options.length > 1 ? 'trips fit' : 'trip fits'}${n ? '' : `, prices start at ${rupees(cheap.price)}`}` : ' '}</p></Ask>
        <Ask title="How crowded can it be?"><div role="group" aria-label="Crowd" className="grid grid-cols-3 gap-2">{CROWDS.map(([k, t]) => <button key={k} type="button" aria-pressed={a.crowd === k} onClick={() => set('crowd', k)} className={`rounded-2xl px-2 pt-3 pb-2.5 transition-colors ${tile(a.crowd === k)}`}><People k={k} /><span className="block mt-1.5 text-[13px] font-bold whitespace-nowrap">{t}</span></button>)}</div></Ask>
        <Ask title="What do you like?"><div role="group" aria-label="What you like" className="grid grid-cols-4 gap-y-3">{Object.entries(TASTE).map(([k, file]) => { const on = a.likes.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => flip(k)} className="group flex flex-col items-center gap-1.5"><span className={`w-14 h-14 rounded-full overflow-hidden ring-offset-2 ring-offset-surface transition ${on ? 'ring-[3px] ring-brand-600' : 'group-hover:ring-2 group-hover:ring-slate-300'}`}><img src={`/places/${file}.jpg`} alt="" className="w-full h-full object-cover" /></span><span className={`text-xs font-bold ${on ? 'text-brand-700' : 'text-slate-600'}`}>{TYPES[k][1]}</span></button>; })}</div>
          {a.places.length > 0 && <button type="button" onClick={() => set('places', [])} className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full bg-brand-100 text-brand-700 text-sm font-semibold">With {a.places.length} chosen {a.places.length > 1 ? 'places' : 'place'}<X className="w-4 h-4" aria-label="Remove" /></button>}</Ask>
      </form>
      <section className="card !p-0 overflow-clip lg:sticky lg:top-24" aria-label="Trips you can take">
        <h2 className="h2 px-5 sm:px-7 pt-5 sm:pt-6">How far can you go?</h2>
        <Note>{msg}</Note>
        {!got && busy && <div className="h-[450px] sm:h-[530px] grid place-items-center"><span className="w-24 h-24 rounded-full bg-slate-100" /></div>}
        {options.length > 0 && <Around city={a.from} home={CITIES[a.from]} options={options} best={best?.seed} at={trip.seed} onPick={setChosen} fits={fits} busy={busy} />}
        {got && !options.length && <div className="h-[440px] grid place-content-center justify-items-center gap-4 text-center px-6"><TriangleAlert className="w-12 h-12 text-moderate" strokeWidth={1.5} /><p className="h2">{got.alert ? `${to} has a safety alert` : got.needs ? `${to} needs ${got.needs} days from ${a.from}` : 'No trip fits these answers'}</p>{got.needs && !got.alert ? <button type="button" className="btn-2" onClick={() => set('days', got.needs)}>Make it {got.needs} days</button> : <button type="button" className="btn-2" onClick={() => setA((x) => ({ ...x, to: '', places: [] }))}>Look everywhere</button>}</div>}
        {trip && <div key={trip.seed} className="fixed inset-x-3 bottom-[76px] z-30 p-3 rounded-[20px] bg-surface shadow-2xl ring-1 ring-slate-200 md:static md:m-3 md:p-4 md:bg-slate-100 md:shadow-none md:ring-0">
          <div className="fade flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 truncate">{trip.title}</p>
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate-600 tnum"><b className={fits(trip) ? 'text-slate-900' : 'text-high'}>{rupees(trip.price)}{fits(trip) && ' each'}{!fits(trip) && `, ${rupees(trip.price - a.budget)} over`}</b><span>{span(trip.minutes)} away</span><CrowdChip c={{ level: trip.level, source: 'guess' }} /></p></div>
            <button type="button" onClick={go} disabled={!usable || busy} className="btn shrink-0">See this trip<ArrowRight className="w-4 h-4 hidden sm:block" /></button></div>
          <ul className="hidden md:flex gap-2 mt-3 overflow-x-auto no-bar">{trip.stops.slice(0, 8).map((s, i) => <li key={s.id} className="rise w-[104px] shrink-0" style={{ animationDelay: `${i * 40}ms` }}><Photo p={s} eager className="w-full h-16 rounded-xl" icon="w-6 h-6" /><span className="block mt-1 text-[11px] font-semibold text-slate-700 truncate" title={s.name}>{s.name}</span></li>)}</ul>
        </div>}
      </section>
    </div>
  );
};
export default TripStudio;
