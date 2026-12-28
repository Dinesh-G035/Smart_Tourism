import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, Bus, Car, Check, CircleDashed, Clock, CloudRain, Coffee, CloudSun, House, Moon, Printer, Route, Star, Sun, Sunset, Ticket, TriangleAlert, Users, Utensils, Wallet } from 'lucide-react';
import Nearby from './Nearby';
import Photo from './Photo';
import { Stepper } from './TripForm';
import { Help, LevelChip, Loading, Note } from './ui';
import { LEVEL, clip, day, rupees } from '../lib/crowd';
import { GUESS, RIDES, clock, dayTone, span } from '../lib/trip';
import { large } from '../lib/types';
import useDark from '../lib/useDark';
import api from '../services/api';

const TripMap = lazy(() => import('./TripMap'));             // the map is large, so it loads after the page

const GUESS_HELP = 'A guess from weekends, holidays and how well known each place is. Where we know the usual hours, those count too. It is not a visitor count.';

// The forecast where there is one. A guess is always worded as a guess.
export const CrowdChip = ({ c, className = '' }) => (c.source === 'forecast' ? <LevelChip f={{ level: c.level, occupancy: c.share }} className={className} />
  : <span className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${LEVEL[c.level].text} ${className}`}><CircleDashed className="w-3.5 h-3.5" />{GUESS[c.level]}</span>);

const Sky = ({ w, className = 'w-4 h-4' }) => { const I = w.rain >= 50 ? CloudRain : w.rain >= 25 ? CloudSun : Sun; return <I className={className} />; };

const Fact = ({ icon: I, big, line, bad, help, children }) => (
  <section className="card !p-5 relative"><span className={`w-10 h-10 rounded-2xl grid place-items-center ${bad ? 'bg-slate-100 text-high' : 'bg-brand-50 text-brand-600'}`}><I className="w-5 h-5" /></span>{help && <span className="absolute top-4 right-4"><Help>{help}</Help></span>}
    <p className="mt-4 text-2xl sm:text-[28px] leading-tight font-extrabold tracking-tight tnum text-slate-900">{big}</p><p className={`text-sm ${bad ? 'text-high font-semibold' : 'text-slate-600'}`}>{line}</p>{children}</section>
);

// Every day drawn on a clock: the road, the meals and each visit at its real time.
// Driving time. A long journey also has a stop for lunch, which is not driving
const drive = (m) => span(m.end - m.start - (m.lunch || 0)) + (m.lunch ? ' + lunch' : '');

// The same number and colour as the pin on the map
const Pin = ({ s, n }) => <b className="absolute bottom-1.5 left-1.5 min-w-[22px] h-[22px] px-1 grid place-items-center rounded-full text-[11px] text-white ring-2 ring-white tnum" style={{ background: dayTone(n) }}>{s.no}</b>;

const DayClock = ({ trip, at, setAt }) => {
  const all = trip.days.flatMap((d) => [...d.moves, ...d.stops.filter((s) => s.start != null)]);
  const lo = Math.floor(Math.min(...all.map((x) => x.start)) / 60), hi = Math.ceil(Math.max(...all.map((x) => x.end)) / 60);
  const x = (m) => `${((m / 60 - lo) / (hi - lo)) * 100}%`, wide = (a, b) => `${((b - a) / 60 / (hi - lo)) * 100}%`;
  const step = hi - lo > 14 ? 3 : 2, ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((h) => h % step === 0);
  const Ride = trip.by === 'bus' ? Bus : Car, dark = useDark();
  return (
    <div className="hidden lg:block">
      <div className="ml-[120px] relative h-5 text-xs font-semibold text-slate-500 tnum">{ticks.map((h) => <span key={h} className={`absolute whitespace-nowrap ${h === lo ? '' : h === hi ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: x(h * 60) }}>{clock(h * 60).replace(':00', '')}</span>)}</div>
      {trip.days.map((d, n) => (
        <div key={d.date} className="grid grid-cols-[120px_1fr] items-start border-t border-slate-100 first-of-type:border-0 py-4">
          <div className="pt-3"><p className="flex items-center gap-2 text-sm font-bold text-slate-900"><span className="w-2.5 h-2.5 rounded-full" style={{ background: dayTone(n, dark) }} />{day(d.date)}</p>{d.weather && <p className="flex items-center gap-1 text-xs text-slate-600 tnum" title={`Rain ${d.weather.rain}%`}><Sky w={d.weather} />{d.weather.tmax}°</p>}{d.why && <p className={`text-xs font-semibold ${d.busy >= .62 ? 'text-high' : 'text-slate-500'}`}>{clip(d.why, 18)}</p>}</div>
          <div className="relative h-[124px]">
            {ticks.map((h) => <span key={h} aria-hidden="true" className="absolute inset-y-0 w-px bg-slate-100" style={{ left: x(h * 60) }} />)}
            {d.moves.map((m, i) => (m.kind === 'free'
              ? <span key={i} title={`Free time, ${span(m.end - m.start)}`} className="absolute top-0 h-20 flex flex-col items-center justify-center gap-1 rounded-2xl bg-slate-100 text-slate-500" style={{ left: x(m.start), width: wide(m.start, m.end) }}><Coffee className="w-4 h-4" />{m.end - m.start >= 90 && <span className="text-[11px] font-semibold">Free time</span>}</span>
              : m.kind === 'meal'
              ? <span key={i} title="Lunch" className="absolute top-[26px] h-7 grid place-items-center text-slate-500" style={{ left: x(m.start), width: wide(m.start, m.end) }}><Utensils className="w-4 h-4" /></span>
              : <span key={i} title={`${m.km} km, ${drive(m)}`} className="absolute top-0 h-20 flex items-center" style={{ left: x(m.start), width: wide(m.start, m.end) }}><span className="w-full border-t-[3px] border-dotted border-slate-300 grow" />
                {m.end - m.start >= 45 && <span className="absolute inset-x-0 flex flex-col items-center gap-0.5 text-slate-600"><span className="bg-surface px-1.5">{m.to == null ? <House className="w-4 h-4" /> : m.start >= 20 * 60 || m.start < 4 * 60 ? <Moon className="w-4 h-4" /> : <Ride className="w-4 h-4" />}</span><span className="text-[11px] font-semibold tnum whitespace-nowrap absolute top-5">{drive(m)}</span></span>}</span>))}
            {d.stops.filter((s) => s.start != null).map((s, i) => { const next = d.stops[i + 1]?.start ?? hi * 60, on = at === s.id; return (
              <button key={s.id} type="button" aria-pressed={on} onClick={() => setAt(s.id)} title={s.name} className="absolute top-0 text-left lift pop" style={{ left: x(s.start), width: wide(s.start, next), animationDelay: `${(n * 2 + i) * 60}ms` }}>
                <span className={`relative block h-20 rounded-2xl overflow-hidden ring-offset-2 ring-offset-surface transition-shadow ${on ? 'ring-[3px] ring-brand-600' : ''}`} style={{ width: `${((s.end - s.start) / (next - s.start)) * 100}%` }}><Photo p={s} eager className="w-full h-full" icon="w-6 h-6" />{s.sunset && <Sunset className="absolute top-1.5 left-1.5 w-6 h-6 p-1 rounded-full bg-black/60 text-white" />}<Pin s={s} n={n} /></span>
                <span className="mt-1.5 pr-2 text-xs font-bold text-slate-900 leading-tight line-clamp-3 break-words">{s.name}</span></button>); })}
            {!d.stops.length && !d.moves.length && <span className="absolute top-7 left-2 text-sm font-semibold text-slate-500">Free day</span>}
          </div>
        </div>))}
    </div>
  );
};

const Stop = ({ s, date, onSwap, wide }) => (
  <div className={`flex gap-4 ${wide ? 'items-center rounded-3xl bg-slate-100 lg:bg-surface lg:shadow-xl p-3' : ''}`}>
    {wide && <Photo p={s} className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl shrink-0" />}
    <div className="min-w-0 flex-1"><p className="font-bold text-slate-900">{s.name}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tnum">
        {wide && s.start != null && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{clock(s.start)} – {clock(s.end)}</span>}
        {s.problem && s.problem !== 'Crowded' ? <span className="flex items-center gap-1 font-bold text-high"><TriangleAlert className="w-3.5 h-3.5" />{s.problem}</span> : <CrowdChip c={s.crowd} />}
        {s.entry > 0 && <span className="flex items-center gap-1"><Ticket className="w-3.5 h-3.5" />{rupees(s.entry)}</span>}
        {s.sunset && <span className="flex items-center gap-1 font-bold text-moderate"><Sunset className="w-3.5 h-3.5" />Sunset {clock(s.sunset)}</span>}
        {wide && !s.hours_known && <span className="flex items-center gap-1" title="We used usual hours for this type of place"><Clock className="w-3.5 h-3.5" />Check opening hours</span>}</div></div>
    <div className={`flex gap-2 shrink-0 print:hidden ${wide ? 'max-lg:hidden' : 'flex-col'}`}><button type="button" className={`btn-2 ${wide ? '' : '!px-3'}`} aria-label={`Swap ${s.name}`} onClick={() => onSwap(s)}><ArrowLeftRight className="w-4 h-4" />{wide && 'Swap'}</button>{wide && <Link to={`/destinations/${s.id}?date=${date}`} className="btn-2">Open</Link>}</div>
  </div>
);

// Phones: the same day as a list from top to bottom.
const DayList = ({ trip, onSwap }) => {
  const Ride = trip.by === 'bus' ? Bus : Car;
  return (
    <ol className="lg:hidden space-y-8 print:block">{trip.days.map((d, n) => { const rows = [...d.moves, ...d.stops.map((s) => ({ kind: 'stop', ...s }))].sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999)); return (
      <li key={d.date}><div className="flex items-center gap-3 mb-3"><p className="font-extrabold text-slate-900">{day(d.date)}</p>{d.weather && <span className="flex items-center gap-1 text-sm text-slate-600 tnum"><Sky w={d.weather} />{d.weather.tmax}°</span>}{d.why && <span className={`text-xs font-semibold ${d.busy >= .62 ? 'text-high' : 'text-slate-500'}`}>{d.why}</span>}</div>
        <ul className="relative space-y-3 before:absolute before:left-[27px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">{rows.map((r, i) => (
          <li key={i} className="relative grid grid-cols-[56px_1fr] gap-3 items-center">
            {r.kind === 'stop' ? <><Link to={`/destinations/${r.id}?date=${d.date}`} aria-label={r.name} className="relative"><Photo p={r} className="w-14 h-14 rounded-2xl ring-4 ring-surface" icon="w-6 h-6" />{r.no && <Pin s={r} n={n} />}</Link><div>{r.start != null && <p className="text-xs font-semibold text-slate-500 tnum">{clock(r.start)}</p>}<Stop s={r} date={d.date} onSwap={onSwap} /></div></>
              : <><span className="justify-self-center w-8 h-8 rounded-full bg-slate-100 ring-4 ring-surface grid place-items-center text-slate-600">{r.kind === 'free' ? <Coffee className="w-4 h-4" /> : r.kind === 'meal' ? <Utensils className="w-4 h-4" /> : r.to == null ? <House className="w-4 h-4" /> : <Ride className="w-4 h-4" />}</span><p className="text-sm text-slate-600 tnum">{r.kind === 'meal' ? 'Lunch' : r.kind === 'free' ? `Free time, ${span(r.end - r.start)}` : `${clock(r.start)} · ${drive(r)}, ${r.km} km${r.to == null ? ' home' : ''}`}</p></>}
          </li>))}{!rows.length && <li className="pl-[68px] text-sm text-slate-500">Free day</li>}</ul></li>); })}</ol>
  );
};

const When = ({ trip, onDate }) => {
  const best = trip.dates.find((d) => d.best);
  const M = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], now = +trip.start.slice(5, 7) - 1;
  return (
    <section className="card space-y-6 print:hidden"><div className="flex flex-wrap items-center justify-between gap-3 min-h-[44px]"><h2 className="h2">Which day is best to start?</h2>{best && <button type="button" className="btn-2 !text-low" onClick={() => onDate(best.date)}><Star className="w-4 h-4" />{day(best.date)} is better</button>}</div>
      <div className="flex gap-1 sm:gap-1.5 overflow-x-auto no-bar -mx-1 px-1 pb-1">{trip.dates.map((d) => { const on = d.date === trip.start; return (
        <button key={d.date} type="button" aria-pressed={on} onClick={() => onDate(d.date)} title={[d.why, d.rain != null && `Rain ${d.rain}%`].filter(Boolean).join(', ')} aria-label={`${day(d.date)}: ${GUESS[d.level]}${d.why ? `, ${d.why}` : ''}${d.rain != null ? `, rain ${d.rain}%` : ''}`} className={`flex-1 min-w-[42px] rounded-2xl pt-2 pb-2 px-1 flex flex-col items-center gap-1.5 transition-colors ${on ? 'bg-slate-100' : 'hover:bg-slate-100'}`}>
          <span className="h-4 text-slate-500">{d.rain >= 50 && <CloudRain className="w-4 h-4" />}</span>
          <span className="h-20 w-full max-w-[26px] flex items-end"><span className="block w-full rounded-lg tall" style={{ height: `${Math.max(d.busy * 100, 8)}%`, background: LEVEL[d.level].css, opacity: on || d.best ? 1 : .55 }} /></span>
          <span className="text-[11px] font-semibold text-slate-500">{day(d.date, { weekday: 'short' })}</span><span className={`text-sm tnum font-bold ${on ? 'text-slate-900' : 'text-slate-600'}`}>{+d.date.slice(8)}</span></button>); })}</div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-slate-600">{Object.entries(LEVEL).map(([k, l]) => <span key={k} className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: l.css }} />{GUESS[k]}</span>)}<span className="flex items-center gap-1.5"><CloudRain className="w-3.5 h-3.5" />Rain likely</span></div>
      {trip.months.length > 0 && <div><p className="flex items-center gap-1 text-sm font-bold text-slate-900">Best months <Help>Green months are usually 33° or cooler with rain on fewer than 3 days in 10. Averages of 2023 to 2025.</Help></p>
        <div className="mt-2 grid grid-cols-12 gap-1">{trip.months.map((m, i) => <span key={i} title={`${m.tmax}°, rain on ${m.rain}% of days`} className={`rounded-xl py-1.5 text-center ${m.good ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500'} ${i === now ? 'ring-2 ring-slate-900' : ''}`}><span className="block text-xs font-bold">{M[i]}{m.good && <span className="sr-only"> good</span>}</span><span className="block text-[11px] tnum">{Math.round(m.tmax)}°</span></span>)}</div></div>}
    </section>
  );
};

const PARTS = [['travel', 'Travel', 'bg-brand-600'], ['stay', 'Room', 'bg-slate-400'], ['food', 'Food', 'bg-slate-300'], ['entry', 'Entry', 'bg-slate-900']];
const Money = ({ trip, rates, onChange }) => {
  const c = trip.cost, [room, setRoom] = useState(trip.room);
  const saveRoom = () => { const v = Math.max(0, +room || 0); if (v !== trip.room) onChange({ room: v }); };
  return (
    <section className="card space-y-5"><h2 className="h2 flex items-center justify-between">What does it cost?<Help>Estimates per person. Bus ₹{rates.bus_km}/km plus ₹{rates.local_day} a day for local rides. Taxi ₹{rates.taxi_km}/km, at least {rates.taxi_min_km} km a day, and ₹{rates.taxi_day} a day for the driver. Own car ₹{rates.own_km}/km for fuel. Food ₹{rates.food_day} a day. Two people share a room.</Help></h2>
      <div className="grid grid-cols-3 gap-2 print:hidden" role="group" aria-label="How you travel">{RIDES.map(([k, t, I]) => <button key={k} type="button" aria-pressed={trip.by === k} onClick={() => onChange({ by: k })} className={`rounded-2xl p-3 text-left transition-colors ${trip.by === k ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}><I className="w-5 h-5" /><span className="block mt-1 text-xs font-semibold">{t}</span><span className={`block font-extrabold tnum ${trip.by === k ? '' : 'text-slate-900'}`}>{rupees(trip.prices[k].total)}</span></button>)}</div>
      <div><div className="flex h-4 rounded-full overflow-hidden gap-0.5 grow" key={c.total}>{PARTS.map(([k, t, tone]) => c[k] > 0 && <span key={k} title={`${t} ${rupees(c[k])}`} className={tone} style={{ flex: c[k] }} />)}</div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">{PARTS.map(([k, t, tone]) => (c[k] > 0 || (k === 'entry' && c.entry_unknown > 0)) && <div key={k} className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-slate-600"><span className={`w-2.5 h-2.5 rounded-full ${tone}`} />{t}</dt><dd className="font-bold tnum text-slate-900">{c[k] > 0 ? rupees(c[k]) : ''}{k === 'entry' && c.entry_unknown > 0 && <span className="font-semibold text-slate-500" title={`Entry fee not known for ${c.entry_unknown} of the places`}>{c[k] > 0 ? ' +' : 'Not known'}</span>}</dd></div>)}</dl></div>
      {trip.people > 1 && <p className="flex items-center justify-between rounded-2xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-900"><span>All {trip.people} people</span><span className="tnum text-lg font-extrabold">{rupees(c.total * trip.people)}</span></p>}
      <div className="grid grid-cols-2 gap-3 print:hidden"><div className="cell"><span className="cell-label">People</span><Stepper name="people" value={trip.people} min={1} max={12} onChange={(v) => onChange({ people: v })} /></div>
        <label className="cell"><span className="cell-label">Room per night</span><span className="flex items-center gap-1"><span className="font-bold text-slate-500">₹</span><input type="number" min="0" step="100" value={room} onChange={(e) => setRoom(e.target.value)} onBlur={saveRoom} onKeyDown={(e) => e.key === 'Enter' && saveRoom()} className="cell-input" /></span></label></div>
    </section>
  );
};

const wet = (trip) => trip.days.filter((d) => d.weather?.rain >= 50);
const TripResult = ({ trip: plan, others, rates, busy, ask: answers, onAdd, onDate, onChange, onSwap, onPick, save }) => {
  // stops are numbered in the order of the trip, for the map and the clock
  const trip = useMemo(() => { let no = 0; return { ...plan, days: plan.days.map((d) => ({ ...d, stops: d.stops.map((s) => ({ ...s, no: s.start == null ? 0 : (no += 1) })) })) }; }, [plan]);
  const stops = useMemo(() => trip.days.flatMap((d, n) => d.stops.map((s) => ({ ...s, date: d.date, n }))), [trip]), onMap = useMemo(() => stops.filter((s) => s.start != null), [stops]);
  const ask = stops.filter((s) => !s.hours_known);
  const [nearby, setNearby] = useState(null), ids = trip.days.map((d) => `${d.date}:${d.stops.map((s) => s.id)}`).join('|');
  useEffect(() => {                                           // other places close to this route
    let on = true;
    setNearby(null);
    api.post('/planner/nearby', { ...answers, by: trip.by, trip: trip.days.map((d) => ({ date: d.date, stops: d.stops.map((s) => s.id) })) }).then((r) => on && setNearby(r.data.places)).catch(() => {});
    return () => { on = false; };
  }, [ids, trip.by]);                                        // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setAt] = useState(null);
  const now = stops.find((s) => s.id === picked) || stops[0];
  const cover = stops.find((s) => s.id === trip.cover) || stops[0];
  const left = trip.budget - trip.cost.total, sky = trip.days.map((d) => d.weather).filter(Boolean), rain = wet(trip);
  const holiday = trip.days.filter((d) => d.why).sort((a, b) => b.busy - a.busy)[0];
  const end = trip.days[trip.days.length - 1].date, short = { day: 'numeric', month: 'short' };
  return (
    <div className={`space-y-6 transition-opacity ${busy ? 'opacity-50 pointer-events-none' : ''}`} aria-busy={busy}>
      <section className="relative isolate overflow-hidden rounded-[32px] text-white min-h-[260px] sm:min-h-[320px] flex flex-col justify-end p-5 sm:p-8 print:min-h-0">
        <Photo key={cover.id} p={{ ...cover, image: large(cover.image) }} eager className="absolute inset-0 -z-10 w-full h-full fade" icon="w-24 h-24" /><span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/30 to-black/5" />
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold">{day(trip.start, short)}{end !== trip.start && ` – ${day(end, short)}`} · from {trip.from}</p><h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight">{trip.title}</h1></div>
          <div className="flex gap-2 print:hidden">{save}<button type="button" aria-label="Print or save as PDF" title="Print or save as PDF" onClick={() => window.print()} className="w-11 h-11 grid place-items-center rounded-2xl bg-white/20 hover:bg-white/30 backdrop-blur"><Printer className="w-5 h-5" /></button></div></div>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Fact icon={Wallet} big={rupees(trip.cost.total)} line={`per person, ${left >= 0 ? `${rupees(left)} left` : `${rupees(-left)} over budget`}`} bad={left < 0} />
        <Fact icon={Route} big={span(trip.journey.minutes)} line={`${trip.journey.km} km · home ${clock(trip.journey.home.split(':').reduce((h, m) => +h * 60 + +m))}`} />
        <Fact icon={Users} big={trip.crowd.source === 'forecast' ? LEVEL[trip.crowd.level].word : GUESS[trip.crowd.level]} line={holiday ? holiday.why : 'Weekdays, no holiday'} bad={trip.crowd.level === 'high'} help={trip.crowd.source === 'forecast' ? undefined : GUESS_HELP} />
        {sky.length > 0 && <Fact icon={rain.length ? CloudRain : Sun} big={`${Math.max(...sky.map((w) => w.tmax))}°`} line={rain.length ? `Rain likely ${rain.length === sky.length ? (sky.length > 1 ? 'every day' : '') : rain.map((d) => day(d.date, { weekday: 'short' })).join(', ')}` : 'Mostly dry'} help={sky.every((w) => w.source === 'usual') ? 'Usual weather for this month. The forecast opens 16 days before.' : undefined} />}
      </div>
      {trip.left_out?.length > 0 && <Note>Left out: {trip.left_out.map((x) => `${clip(x.name)} (${x.why.toLowerCase()})`).join(', ')}</Note>}
      {onMap.length > 0 && <Suspense fallback={<Loading h="h-[460px] lg:h-[620px]" />}><TripMap trip={trip} stops={onMap} at={now.id} picked={picked} onAt={setAt} nearby={nearby} card={<Stop s={now} date={now.date} onSwap={onSwap} wide />} /></Suspense>}
      <section className="card space-y-5"><div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><h2 className="h2">Your {trip.days.length > 1 ? 'days' : 'day'}</h2>{ask.length > 0 && <span title={ask.map((s) => s.name).join(', ')} className="flex items-center gap-1.5 text-sm text-slate-600"><Clock className="w-4 h-4" />Check opening hours for {ask.length} of {stops.length} places</span>}</div><DayClock trip={trip} at={now.id} setAt={setAt} /><DayList trip={trip} onSwap={onSwap} /></section>
      {nearby?.length > 0 && <Nearby places={nearby} onAdd={onAdd} />}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-6 items-start"><When trip={trip} onDate={onDate} /><Money key={`${trip.room}`} trip={trip} rates={rates} onChange={onChange} /></div>
      {others.length > 0 && <section className="space-y-4 print:hidden"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{others.every(([, t]) => t.title === trip.title) ? `Another way to see ${trip.title}` : 'Also good for you'}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">{others.map(([i, t]) => { const all = t.days.flatMap((d) => d.stops), c = all.find((s) => s.id === t.cover) || all[0]; return (
          <button key={i} type="button" onClick={() => onPick(i)} className="lift text-left"><span className="relative block h-48 rounded-3xl overflow-hidden"><Photo p={c} className="w-full h-full" /><span className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" /><span className="absolute left-4 bottom-3 text-white"><span className="block text-2xl font-extrabold tracking-tight">{t.title}</span><span className="block text-sm">{all.length} {all.length > 1 ? 'stops' : 'stop'} · {span(t.journey.minutes)} away</span></span></span>
            <span className="mt-3 flex items-center justify-between gap-3"><span className={`font-extrabold tnum ${t.checks.budget ? 'text-slate-900' : 'text-high'}`}>{rupees(t.cost.total)}</span><CrowdChip c={t.crowd} /></span></button>); })}</div></section>}
    </div>
  );
};
export const SavedMark = () => <><Check className="w-4 h-4" />Saved</>;
export default TripResult;
