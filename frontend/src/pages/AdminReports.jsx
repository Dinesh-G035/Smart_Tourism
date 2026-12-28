import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, MapPin, Phone, Star } from 'lucide-react';
import AdminTaps from '../components/AdminTaps';
import { Loading, Note, Sample, Segs } from '../components/ui';
import api from '../services/api';
import { download, errorText, useGet, when } from '../lib/crowd';

const LANES = [['new', 'New'], ['reviewing', 'Checking'], ['resolved', 'Done']];
const Empty = ({ children }) => <p className="col-span-full flex items-center justify-center gap-2 rounded-3xl bg-slate-100 text-slate-600 text-sm font-semibold py-10"><CheckCircle2 className="w-5 h-5 text-low" />{children}</p>;

const AlertForm = ({ act, place, about }) => {
  const { data } = useGet('/destinations');
  const [f, setF] = useState({ destination: place || '', severity: 'warning', message: about ? `Take care: ${about} reported here` : '' });
  return (
    <form className="card grid grid-cols-1 sm:grid-cols-[1fr_190px_1.5fr_auto] gap-3 items-end" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api.post('/admin/alerts', f))) setF({ ...f, message: '' }); }}>
      <label><span className="label">Place</span><select required className="field" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })}><option value="">Choose</option>{[...(data?.destinations || [])].sort((a, b) => a.name.localeCompare(b.name)).map((d) => <option key={d._id} value={d._id}>{d.name}, {d.district}</option>)}</select></label>
      <label><span className="label">How serious?</span><select className="field" value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}><option value="info">Notice only</option><option value="warning">Warning</option><option value="danger">Danger</option></select></label>
      <label><span className="label">Message for tourists</span><input required maxLength={200} className="field" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
      <button className="btn">Publish</button>
      <p className="text-xs text-slate-500 sm:col-span-4">Warning and danger also remove the place from suggestions and trip plans.</p>
    </form>
  );
};

const AdminReports = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'sos';
  const { data, error, reload } = useGet('/admin/reports');
  const [msg, setMsg] = useState('');
  const act = async (fn) => { setMsg(''); try { await fn(); await reload(); return true; } catch (e) { setMsg(errorText(e)); return false; } };
  const set = (kind, id, status) => act(() => api.patch(`/admin/${kind}/${id}`, { status }));
  if (!data) return <div className="page"><h1 className="h1">Reports</h1>{error ? <Note>{error}</Note> : <Loading />}</div>;
  const open = { sos: data.sos.filter((s) => s.status === 'open').length, incidents: data.incidents.filter((s) => ['new', 'reviewing'].includes(s.status)).length, feedback: data.feedback.filter((s) => s.status === 'pending').length, alerts: data.alerts.filter((s) => s.active).length };
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="h1">Reports</h1>{['incidents', 'feedback'].includes(tab) && data[tab].length > 0 && <button type="button" className="btn-2" onClick={() => download(`/reports/${tab}.csv`, `${tab}.csv`).catch((e) => setMsg(errorText(e)))}><Download className="w-4 h-4" />Download CSV</button>}</div>
      <Segs label="Report type" value={tab} onChange={(t) => setParams({ tab: t })} options={[['sos', 'SOS', open.sos], ['incidents', 'Problems', open.incidents], ['feedback', 'Cleanliness', open.feedback], ['alerts', 'Safety alerts', open.alerts], ['taps', 'Crowd now']]} />
      <Note>{msg}</Note>

      {tab === 'sos' && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{data.sos.map((s) => <article key={s.id} className={`card space-y-3 ${s.status === 'closed' ? 'opacity-60' : ''}`}><div className="flex justify-between gap-2"><span className="font-bold text-slate-900">{s.user || 'Deleted account'}</span><span className={`text-sm font-bold ${s.status === 'open' ? 'text-high' : 'text-slate-500'}`}>{s.status === 'open' ? 'Needs help' : 'Closed'}</span></div><p className="text-sm text-slate-500">{when(s.created_at)}</p>
        <div className="flex flex-wrap gap-2">{s.phone && <a href={`tel:${s.phone}`} className="btn-2"><Phone className="w-4 h-4" />Call</a>}{s.latitude != null ? <a href={`https://www.google.com/maps/search/?api=1&query=${s.latitude},${s.longitude}`} target="_blank" rel="noreferrer" className="btn-2"><MapPin className="w-4 h-4" />Map</a> : <span className="text-sm text-slate-500 self-center">Location not shared</span>}{s.status === 'open' && <button type="button" className="btn" onClick={() => set('sos', s.id, 'closed')}>Close</button>}</div></article>)}{!data.sos.length && <Empty>No SOS alerts</Empty>}</div>}

      {tab === 'incidents' && !data.incidents.length && <Empty>No problems reported</Empty>}
      {tab === 'incidents' && data.incidents.length > 0 && <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">{LANES.map(([k, t], i) => { const list = data.incidents.filter((x) => x.status === k || (k === 'resolved' && x.status === 'rejected')); return (
        <section key={k} className="space-y-3"><h2 className="font-bold text-slate-900">{t} <span className="text-slate-500 tnum">{list.length}</span></h2>{list.map((x) => <article key={x.id} className="card !p-4 space-y-2"><p className="font-bold text-slate-900 capitalize">{x.type}</p><p className="text-sm text-slate-500">{x.place}, {when(x.created_at)}</p><p className="text-sm text-slate-700 line-clamp-3 break-words" title={x.details}>{x.details}</p>{x.status === 'rejected' && <p className="text-xs font-semibold text-slate-500">Rejected</p>}
          {i < 2 && <div className="flex gap-2 pt-1"><button type="button" className="btn" onClick={() => set('incidents', x.id, LANES[i + 1][0])}>{i ? 'Resolve' : 'Start checking'}</button><button type="button" className="btn-2" onClick={() => set('incidents', x.id, 'rejected')}>Reject</button></div>}{x.status !== 'rejected' && x.status !== 'new' && <button type="button" className="text-sm font-semibold text-brand-600 min-h-[40px]" onClick={() => setParams({ tab: 'alerts', place: x.destination_id, about: x.type })}>Warn tourists</button>}</article>)}{!list.length && <Empty>Nothing here</Empty>}</section>); })}</div>}

      {tab === 'feedback' && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{[...data.feedback].sort((a, b) => (b.status === 'pending') - (a.status === 'pending')).map((x) => <article key={x.id} className="card space-y-2"><div className="flex justify-between"><span className="flex" role="img" aria-label={`${x.rating} of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-4 h-4 ${n <= x.rating ? 'fill-current text-moderate' : 'text-slate-300'}`} />)}</span><Sample show={!!x.is_sample} /></div><p className="text-sm font-semibold text-slate-900"><span className="capitalize">{x.area}</span>, {x.place}</p>{x.comment && <p className="text-sm text-slate-600 break-words">{x.comment}</p>}
        {x.status === 'pending' ? <div className="flex gap-2 pt-1"><button type="button" className="btn" onClick={() => set('feedback', x.id, 'approved')}>Publish</button><button type="button" className="btn-2" onClick={() => set('feedback', x.id, 'rejected')}>Reject</button></div> : <p className="text-xs font-semibold text-slate-500">{x.status === 'approved' ? 'Published' : 'Rejected'}</p>}</article>)}{!data.feedback.length && <Empty>No ratings yet</Empty>}</div>}

      {tab === 'taps' && <AdminTaps taps={data.taps || []} set={set} />}

      {tab === 'alerts' && <><AlertForm act={act} place={params.get('place')} about={params.get('about')} /><div className="space-y-3">{data.alerts.map((a) => <div key={a.id} className={`card !p-4 flex flex-wrap items-center justify-between gap-3 ${a.active ? '' : 'opacity-60'}`}><span className="min-w-0"><span className="block font-bold text-slate-900 break-words">{a.message}</span><span className="text-sm text-slate-500"><span className="capitalize">{a.severity}</span>, {a.place}, {when(a.created_at)}</span></span>{a.active ? <button type="button" className="btn-2" onClick={() => act(() => api.delete(`/admin/alerts/${a.id}`))}>End alert</button> : <span className="text-sm font-semibold text-slate-500">Ended</span>}</div>)}{!data.alerts.length && <Empty>No safety alerts</Empty>}</div></>}
    </div>
  );
};
export default AdminReports;
