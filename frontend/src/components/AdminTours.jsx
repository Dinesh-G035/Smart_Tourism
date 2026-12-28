import React, { useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { Loading, Note, Sample } from './ui';
import api from '../services/api';
import { errorText, rupees, useGet } from '../lib/crowd';

const BLANK = { operator: '', name: '', price: '', days: 1, start_time: '06:00', stops: '', includes: '', booking_url: '' };
const FIELDS = [['name', 'Tour name', {}], ['operator', 'Operator', {}], ['price', 'Price per person (₹)', { type: 'number', min: 1 }], ['days', 'Days', { type: 'number', min: 1, max: 30 }], ['start_time', 'Starts at', { type: 'time' }],
  ['stops', 'Places, with commas', { placeholder: 'Madurai, Thanjavur' }], ['includes', 'Included, with commas', { placeholder: 'Hotel, Breakfast' }], ['booking_url', 'Operator’s booking link', { type: 'url', placeholder: 'https://', required: false }]];

const AdminTours = () => {
  const { data, error, reload } = useGet('/tours');
  const [f, setF] = useState(BLANK);
  const [msg, setMsg] = useState({});
  const act = async (fn, ok) => { setMsg({}); try { await fn(); await reload(); setMsg({ ok }); return true; } catch (e) { setMsg({ bad: errorText(e) }); return false; } };
  if (!data) return error ? <Note>{error}</Note> : <Loading />;
  return (
    <div className="space-y-6">
      <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api.post('/admin/tours', f), 'Tour added')) setF(BLANK); }}>
        <h2 className="h2">Add a tour</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{FIELDS.map(([k, t, p]) => <label key={k}><span className="label">{t}</span><input required {...p} className="field" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}</div>
        <Note>{msg.bad}</Note><Note kind="ok">{msg.ok}</Note><button className="btn">Add tour</button>
      </form>
      {!data.tours.length && <p className="card text-slate-600">No tours yet.</p>}
      {data.tours.length > 0 && <section className="card !py-2 divide-y divide-slate-100">{data.tours.map((t) => <div key={t.id} className="py-3 flex items-center gap-3"><span className="min-w-0 flex-1"><span className="flex items-center gap-2 font-semibold text-slate-900"><span className="truncate">{t.name}</span><Sample show={t.is_sample} /></span><span className="block text-sm text-slate-500 truncate">{t.operator} · {t.days} {t.days > 1 ? 'days' : 'day'} · {t.stops.join(', ')}</span></span><span className="font-bold tnum text-slate-900">{rupees(t.price)}</span>{t.booking_url && <a href={t.booking_url} target="_blank" rel="noreferrer" aria-label="Open booking link" className="w-10 h-10 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><ExternalLink className="w-4 h-4" /></a>}<button type="button" aria-label={`Delete ${t.name} by ${t.operator}`} onClick={() => act(() => api.delete(`/admin/tours/${t.id}`), 'Tour deleted')} className="w-10 h-10 grid place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Trash2 className="w-4 h-4" /></button></div>)}{!data.tours.length && <p className="py-4 text-slate-500 text-sm">No tours yet</p>}</section>}
    </div>
  );
};
export default AdminTours;
