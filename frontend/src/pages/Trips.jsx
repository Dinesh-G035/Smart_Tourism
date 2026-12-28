import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Check, ExternalLink, Pencil, TriangleAlert } from 'lucide-react';
import MyTrips from '../components/MyTrips';
import TripStudio from '../components/TripStudio';
import TripResult, { SavedMark } from '../components/TripResult';
import { Loading, Note, Sample, Segs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { day, errorText, isoToday, rupees, useGet } from '../lib/crowd';
import { CROWDS, clock, past, read, write } from '../lib/trip';

const Planner = () => {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const here = useLocation();
  const { data } = useGet('/destinations');
  const [got, setGot] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(0);
  const [kept, setKept] = useState('');                       // the trip that was saved, so another one can be saved too
  const turn = useRef(0);
  const query = params.toString(), edit = params.has('edit'), ready = !!params.get('date') && !past(params.get('date'));
  const ask = useMemo(() => read(params, user?.home), [query, user?.home]);       // eslint-disable-line react-hooks/exhaustive-deps
  const places = data?.destinations || [];
  const go = (a, replace) => setParams(write(a), { replace: !!replace });
  // the answers stay behind in the history, so Back returns to them
  const plan = (a) => { setParams(`${write(a)}&edit=1`, { replace: true }); go(a); };
  useEffect(() => {
    if (!ready || edit) { setGot(null); return; }
    const mine = ++turn.current;                             // only the newest answer is shown
    setBusy(true); setMsg('');
    api.post('/planner', ask).then((r) => { if (mine === turn.current) { setGot(r.data); setPick(0); } }).catch((e) => { if (mine === turn.current) { setGot(null); setMsg(errorText(e)); } }).finally(() => mine === turn.current && setBusy(false));
  }, [query]);                                               // eslint-disable-line react-hooks/exhaustive-deps
  const trip = got?.trips[pick];
  const mark = trip && JSON.stringify([trip.start, trip.by, trip.people, trip.room, trip.days.map((d) => d.stops.map((s) => s.id))]);
  const ids = trip ? trip.days.flatMap((d) => d.stops.map((s) => s.id)) : [];
  // the same trip, when only the money, the ride or the date changes
  const hold = (more) => go({ ...ask, pick: trip.seed, ...more }, true);
  const swap = (s) => go({ ...ask, to: ask.to === `place:${s.id}` ? '' : ask.to, places: ids.filter((x) => x !== s.id), skip: [...ask.skip, s.id], pick: 0 }, true);
  // the new place comes first in the list, so it is the last one to be left out when time is short
  const add = (p) => { go({ ...ask, places: [p.id, ...ids].slice(0, 28), skip: ask.skip.filter((x) => x !== p.id), pick: 0 }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const keep = async () => {
    setMsg('');
    try { await api.post('/trips', { ask, budget: ask.budget, days: trip.days.map((d) => ({ date: d.date, stops: d.stops.map((s) => s.id) })) }); setKept(mark); } catch (e) { setMsg(errorText(e)); }
  };
  const to = ask.to.startsWith('place:') ? places.find((p) => p._id === ask.to.slice(6))?.name || 'this place' : ask.to || trip?.title || 'Anywhere good';
  if (!ready || edit || (msg && !got && !busy)) return <div className="space-y-8">{data ? <TripStudio key={query} start={{ ...ask, date: past(ask.date) ? isoToday() : ask.date }} places={places} onPlan={plan} /> : <Loading h="h-[560px]" />}<Note>{msg}</Note>{!ready && user && <MyTrips />}</div>;
  return (
    <div className="space-y-6">
      <button type="button" onClick={() => setParams(`${write({ ...ask, pick: trip?.seed || ask.pick })}&edit=1`)} className="card !p-3 !pl-5 w-full flex items-center justify-between gap-3 text-left hover:bg-slate-100 transition-colors print:hidden" aria-label="Change your answers">
        <span className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-slate-600 tnum"><b className="text-slate-900">{ask.from} → {to}</b><span>{day(ask.date)}, {clock(ask.time.split(':').reduce((h, m) => +h * 60 + +m))}</span><span>{ask.days} {ask.days > 1 ? 'days' : 'day'}</span><span>{rupees(ask.budget)}</span><span>{CROWDS.find(([k]) => k === ask.crowd)?.[1]}</span></span>
        <span className="btn-2 shrink-0"><Pencil className="w-4 h-4" /><span className="hidden sm:inline">Change</span></span></button>
      <Note>{msg}</Note>
      {got?.fits && <div className="card !py-4 flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 font-bold text-slate-900"><TriangleAlert className="w-5 h-5 text-moderate" />{rupees(ask.budget)} covers {got.fits} {got.fits > 1 ? 'days' : 'day'}</p><button type="button" className="btn-2" onClick={() => go({ ...ask, days: got.fits, places: [], skip: [], pick: 0 })}>Make it {got.fits} {got.fits > 1 ? 'days' : 'day'}</button></div>}
      {trip ? <TripResult trip={trip} rates={got.rates} busy={busy} ask={ask} onAdd={add} others={got.trips.map((t, i) => [i, t]).filter(([i]) => i !== pick)} onPick={(i) => { setPick(i); window.scrollTo({ top: 0, behavior: 'smooth' }); }} onDate={(d) => hold({ date: d })} onChange={hold} onSwap={swap}
        save={!user ? <Link to={`/login?redirect=${encodeURIComponent(here.pathname + here.search)}`} className="btn">Sign in to save</Link> : kept === mark ? <Link to="/trips" className="btn"><SavedMark /></Link> : <button type="button" className="btn" onClick={keep}>Save trip</button>} />
        : busy ? <div className="space-y-6"><Loading h="h-[320px]" /><div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[1, 2, 3, 4].map((n) => <Loading key={n} h="h-36" />)}</div></div>
          : got && <section className="card text-center py-14 space-y-4"><TriangleAlert className="w-12 h-12 mx-auto text-moderate" strokeWidth={1.5} /><p className="h2">{got.alert ? `${to} has a safety alert` : got.needs ? `${to} needs ${got.needs} days from ${ask.from}` : 'No trip fits these answers'}</p>
            {got.needs && !got.alert ? <button type="button" className="btn" onClick={() => go({ ...ask, days: got.needs })}>Make it {got.needs} days</button> : <button type="button" className="btn" onClick={() => go({ ...ask, to: '', places: [], skip: [] })}>Find somewhere else</button>}</section>}
    </div>
  );
};

const Tours = () => {
  const { data, error } = useGet('/tours');
  const [params, setParams] = useSearchParams();
  const max = Number(params.get('max')) || 0;
  const [name, setName] = useState('');
  const [hot, setHot] = useState(null);
  const all = data?.tours || [];
  const names = useMemo(() => [...new Set(all.map((t) => t.name))], [all]);
  if (!data) return error ? <Note>{error}</Note> : <Loading />;
  if (!all.length) return <section className="card text-center space-y-2 py-16"><p className="h2">No tours yet</p><p className="text-slate-600">Tours appear here once operators share them.</p></section>;
  const dear = Math.max(...all.map((t) => t.price), 1000);
  const shown = all.filter((t) => (!name || t.name === name) && (!max || t.price <= max));
  const top = Math.max(...all.map((t) => t.price / t.days), 1) * 1.1;
  return (
    <div className="space-y-6">
      <Segs label="Tour" value={name} onChange={setName} options={[['', 'All', all.length], ...names.map((n) => [n, n, all.filter((t) => t.name === n).length])]} />
      <label className="card !py-4 flex flex-wrap items-center gap-x-4 gap-y-2"><span className="text-sm font-semibold text-slate-700">Budget</span><input type="range" aria-label="Highest price" min="500" step="100" max={dear} value={max ? Math.min(max, dear) : dear} onChange={(e) => setParams({ tab: 'tours', ...(+e.target.value < dear ? { max: e.target.value } : {}) }, { replace: true })} className="flex-1 min-w-[90px] accent-[#047857]" /><span className="font-bold tnum text-slate-900 w-16 text-right">{max && max < dear ? rupees(max) : 'Any'}</span></label>
      {!shown.length && <p className="card text-slate-600">No tour at this price. <button type="button" className="font-semibold text-brand-600 min-h-[40px]" onClick={() => { setName(''); setParams({ tab: 'tours' }); }}>Show all</button></p>}
      {shown.length > 0 && <section className="card"><h2 className="h2 flex items-center gap-2">Which costs least per day? <Sample show={all.some((t) => t.is_sample)} /></h2>
        <div className="mt-4 space-y-1">{[...shown].sort((a, b) => a.price / a.days - b.price / b.days).map((t) => <div key={t.id} onMouseEnter={() => setHot(t.id)} onMouseLeave={() => setHot(null)} className={`grid grid-cols-[130px_1fr_70px] sm:grid-cols-[240px_1fr_80px] items-center gap-3 min-h-[40px] transition-opacity ${hot && hot !== t.id ? 'opacity-40' : ''}`}><span className="text-sm text-slate-700 truncate" title={`${t.name}, ${t.operator}`}>{t.name}, {t.operator.replace('Sample ', '')}</span><span className="relative h-0.5 bg-slate-200"><span className="absolute w-4 h-4 -top-[7px] -ml-2 rounded-full bg-action pop" style={{ left: `${(t.price / t.days / top) * 100}%` }} /></span><span className="text-sm font-bold text-right tnum text-slate-900">{rupees(Math.round(t.price / t.days))}</span></div>)}</div></section>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">{shown.map((t) => (
        <article key={t.id} onMouseEnter={() => setHot(t.id)} onMouseLeave={() => setHot(null)} className={`card space-y-3 transition-opacity ${hot && hot !== t.id ? 'opacity-60' : ''}`}>
          <div className="flex justify-between gap-3"><div><h3 className="font-bold text-slate-900">{t.name}</h3><p className="text-sm text-slate-500">{t.operator}</p></div><p className="text-xl font-extrabold tnum text-slate-900">{rupees(t.price)}</p></div>
          <p className="text-sm font-semibold text-slate-700">{t.days} {t.days > 1 ? 'days' : 'day'}, from {t.start_time} · {t.stops.join(' → ')}</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">{t.includes.map((x) => <li key={x} className="flex items-center gap-1"><Check className="w-3.5 h-3.5 text-low" />{x}</li>)}</ul>
          {t.booking_url ? <a href={t.booking_url} target="_blank" rel="noreferrer" className="btn-2 w-full">Book with operator<ExternalLink className="w-4 h-4" /></a> : <p className="text-xs text-slate-500">No booking link yet</p>}
        </article>))}</div>
    </div>
  );
};

const Trips = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'tours' ? 'tours' : 'plan';
  return <div className="page">{(tab === 'tours' || !params.get('date') || params.has('edit')) && <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><h1 className="h1">{tab === 'tours' ? 'Tours' : 'Where to next?'}</h1><Segs label="Trips" value={tab} onChange={(t) => setParams(t === 'tours' ? { tab: t } : {})} options={[['plan', 'Plan my own'], ['tours', 'Compare tours']]} /></div>}{tab === 'plan' ? <Planner /> : <Tours />}</div>;
};
export default Trips;
