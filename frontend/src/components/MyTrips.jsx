import React, { useState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';
import TripDays from './TripDays';
import { Note, Sample } from './ui';
import api from '../services/api';
import { day, errorText, rupees, useGet } from '../lib/crowd';

// Saved trips, checked again every time the page opens.
const MyTrips = () => {
  const { data, reload } = useGet('/trips');
  const [at, setAt] = useState(null);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  const trips = data?.trips || [];
  if (!trips.length) return null;
  const trip = trips.find((t) => t.id === at) || trips[0];
  const act = async (fn) => { setMsg(''); setSure(false); try { await fn(); await reload(); } catch (e) { setMsg(errorText(e)); } };
  const stops = trip.days.flatMap((d) => d.stops);
  const bad = stops.filter((s) => s.problem).length;
  const span = (t) => { const a = t.days[0].date, b = t.days[t.days.length - 1].date; return a === b ? day(a) : `${day(a, { day: 'numeric', month: 'short' })} – ${day(b, { day: 'numeric', month: 'short' })}`; };
  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="h2 flex items-center gap-2">Your trip <Sample show={stops.some((s) => s.forecast?.is_sample)} /></h2>
        <div className="flex items-center gap-1 max-w-full overflow-x-auto">{trips.map((t) => <button key={t.id} type="button" aria-pressed={t.id === trip.id} onClick={() => { setAt(t.id); setSure(false); }} className={`seg ${t.id === trip.id ? 'seg-on' : ''}`}>{span(t)}</button>)}
          {sure ? <button type="button" className="btn-2 !text-high whitespace-nowrap" onClick={() => act(() => api.delete(`/trips/${trip.id}`))}>Delete trip?</button> : <button type="button" aria-label="Delete this trip" title="Delete this trip" onClick={() => setSure(true)} className="w-10 h-10 shrink-0 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Trash2 className="w-4 h-4" /></button>}</div>
      </div>
      {bad > 0 && <p role="status" className="flex items-center gap-2 text-sm font-bold text-high"><TriangleAlert className="w-4 h-4" />{bad} {bad > 1 ? 'stops need' : 'stop needs'} a change</p>}
      <TripDays days={trip.days} onSwap={(s) => act(() => api.patch(`/trips/${trip.id}`, { from: s.id, to: s.swap.id }))} />
      <p className={`text-sm font-semibold tnum ${trip.checks.budget ? 'text-slate-600' : 'text-high'}`}>About {rupees(trip.cost.total)} of {rupees(trip.budget)}</p>
      <Note>{msg}</Note>
    </section>
  );
};
export default MyTrips;
