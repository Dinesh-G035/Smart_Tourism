import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Loading, Note } from './ui';
import api from '../services/api';
import { day, errorText, isoToday, useGet } from '../lib/crowd';

const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Three months of days. Pick one or two days, name the event, and the forecast updates.
const AdminCalendar = () => {
  const { data, error, reload } = useGet('/admin/events');
  const [pick, setPick] = useState([]);
  const [f, setF] = useState({ name: '', kind: 'festival', district: '' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  if (!data) return error ? <Note>{error}</Note> : <Loading />;
  const now = new Date(), today = isoToday();
  const months = [0, 1, 2].map((n) => new Date(now.getFullYear(), now.getMonth() + n, 1));
  const on = (d) => data.events.filter((e) => e.date === d);
  const click = (d) => { setMsg({}); setPick(pick.length === 1 && d > pick[0] ? [pick[0], d] : [d]); };
  const inside = (d) => pick.length === 2 ? d >= pick[0] && d <= pick[1] : d === pick[0];
  const act = async (fn, ok) => { setBusy(true); setMsg({}); try { await fn(); await reload(); setMsg({ ok }); setPick([]); setF({ ...f, name: '' }); } catch (e) { setMsg({ bad: errorText(e) }); } setBusy(false); };
  const shown = pick.length ? data.events.filter((e) => inside(e.date)) : data.events.slice(0, 8);
  return (
    <section className="card space-y-5">
      <h2 className="h2">Which days bring crowds?</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{months.map((m) => {
        const y = m.getFullYear(), k = m.getMonth(), pad = (m.getDay() + 6) % 7, len = new Date(y, k + 1, 0).getDate();
        return <div key={`${y}-${k}`}><p className="font-bold text-slate-900 mb-2">{m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} className="text-slate-500 font-semibold">{x}</span>)}{Array.from({ length: pad }, (_, i) => <span key={`p${i}`} />)}
            {Array.from({ length: len }, (_, i) => { const d = iso(y, k, i + 1), ev = on(d); return <button key={d} type="button" disabled={d < today} aria-pressed={inside(d)} aria-label={`${day(d)}${ev.length ? `, ${ev.map((e) => e.name).join(', ')}` : ''}`} title={ev.map((e) => e.name).join(', ')} onClick={() => click(d)} className={`h-10 rounded-lg font-semibold tnum disabled:opacity-30 ${inside(d) ? 'bg-action text-white' : ev.length ? 'bg-moderate/20 text-moderate underline underline-offset-4' : 'text-slate-700 hover:bg-slate-100'}`}>{i + 1}</button>; })}</div></div>;
      })}</div>
      {pick.length > 0 && <form className="grid grid-cols-1 sm:grid-cols-[1.5fr_150px_1fr_auto] gap-3 items-end rise" onSubmit={(e) => { e.preventDefault(); act(() => api.post('/admin/events', { ...f, date: pick[0], end: pick[1] || pick[0] }), 'Added. Forecasts updated.'); }}>
        <label><span className="label">{pick.map((d) => day(d, { day: 'numeric', month: 'short' })).join(' to ')}</span><input required autoFocus maxLength={80} placeholder="Name of the event" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label><span className="label">Type</span><select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="festival">Festival</option><option value="public">Holiday</option></select></label>
        <label><span className="label">Where</span><select className="field" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })}><option value="">All Tamil Nadu</option>{data.districts.map((d) => <option key={d}>{d}</option>)}</select></label>
        <button className="btn" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button></form>}
      <Note>{msg.bad}</Note><Note kind="ok">{msg.ok}</Note>
      <ul className="flex flex-wrap gap-2">{shown.map((e) => <li key={e.id} className="inline-flex items-center gap-2 pl-3 rounded-full bg-slate-100 text-sm font-semibold text-slate-700">{day(e.date, { day: 'numeric', month: 'short' })} · {e.name}{e.district && `, ${e.district}`}<button type="button" aria-label={`Remove ${e.name} on ${day(e.date)}`} disabled={busy} onClick={() => act(() => api.delete(`/admin/events/${e.id}`), 'Removed. Forecasts updated.')} className="w-10 h-10 grid place-items-center rounded-full hover:bg-slate-200"><X className="w-4 h-4" /></button></li>)}</ul>
    </section>
  );
};
export default AdminCalendar;
