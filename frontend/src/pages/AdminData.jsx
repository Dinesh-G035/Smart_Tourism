import React, { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import AdminCalendar from '../components/AdminCalendar';
import AdminTours from '../components/AdminTours';
import { Loading, Note, Sample, Segs } from '../components/ui';
import api from '../services/api';
import { day, errorText, num, useGet } from '../lib/crowd';

const template = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['destination,date,count,source\nMeenakshi Amman Temple,2026-01-31,21450,Ticket counter\n'], { type: 'text/csv' }));
  a.download = 'visitor-counts-template.csv'; a.click(); URL.revokeObjectURL(a.href);
};

const Visitors = () => {
  const { data, error, reload } = useGet('/admin/data');
  const [file, setFile] = useState(null);
  const [res, setRes] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef();
  const send = async (f, save) => {
    if (!f) return;
    setBusy(true); setMsg(''); setFile(f);
    const body = new FormData(); body.append('file', f); body.append('save', save);
    try { setRes((await api.post('/admin/import', body, { headers: { 'Content-Type': 'multipart/form-data' } })).data); if (save) reload(); } catch (e) { setRes(null); setMsg(errorText(e)); }
    setBusy(false); if (input.current) input.current.value = '';
  };
  const total = res ? res.accepted + res.rejected : 0;
  const months = data ? [...new Set(data.places.flatMap((p) => Object.keys(p.months)))].sort().slice(-24) : [];
  return (
    <div className="space-y-6">
      <section className="card space-y-5">
        <div className="flex items-center justify-between gap-3"><h2 className="h2">Add visitor counts</h2><button type="button" className="btn-2" onClick={template}><Download className="w-4 h-4" />Template</button></div>
        <button type="button" disabled={busy} onClick={() => input.current.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); send(e.dataTransfer.files[0], false); }}
          className={`w-full rounded-2xl border-2 border-dashed py-10 grid place-items-center gap-2 transition-colors ${over ? 'border-brand-600 bg-brand-50' : 'border-slate-300 hover:bg-slate-100'}`}>
          {file ? <FileSpreadsheet className="w-8 h-8 text-brand-600" /> : <Upload className="w-8 h-8 text-slate-400" />}<span className="font-bold text-slate-900">{busy ? 'Checking…' : file ? file.name : 'Drop a CSV of daily visitors'}</span><span className="text-sm text-slate-500">{file ? 'Choose another file' : 'destination, date, count'}</span>
        </button>
        <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="CSV file" onChange={(e) => send(e.target.files[0], false)} />
        <Note>{msg}</Note>
        {res && <div className="space-y-3 rise" role="status">
          <div className="flex justify-between font-bold tnum"><span className="text-low">{num(res.accepted)} good rows</span><span className={res.rejected ? 'text-high' : 'text-slate-500'}>{num(res.rejected)} rejected</span></div>
          {total > 0 && <div className="flex h-4 rounded-full overflow-hidden gap-0.5 grow"><span className="bg-low" style={{ flex: res.accepted }} /><span className="bg-high" style={{ flex: res.rejected }} /></div>}
          <div className="flex flex-wrap gap-2">{Object.entries(res.kinds).map(([k, n]) => <span key={k} title={`Lines ${res.problems.filter((p) => p.kind === k).slice(0, 12).map((p) => p.line).join(', ')}`} className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 first-letter:uppercase">{k} <span className="tnum">{n}</span></span>)}{res.outliers > 0 && <span title="Kept, but marked. Festivals can be this big." className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-moderate">Unusually high {res.outliers}</span>}</div>
          {res.saved ? <div className="flex flex-wrap items-center gap-4"><span className="flex items-center gap-2 font-bold text-low"><CheckCircle2 className="w-5 h-5" />Saved</span><Link to="/admin/dashboard" className="btn">Next: train the model</Link></div>
            : res.accepted > 0 && <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn" disabled={busy} onClick={() => send(file, true)}>Save {num(res.accepted)} rows</button><span className="text-sm text-slate-500">Replaces [Sample] data for {res.places} place{res.places > 1 ? 's' : ''}</span></div>}
        </div>}
      </section>
      {!data ? (error ? <Note>{error}</Note> : <Loading />) : <section className="card space-y-3">
        <h2 className="h2">Which places have enough data?</h2>
        {!data.places.some((p) => p.days) && <p className="text-slate-600">None yet. A place needs 14 days for a rough forecast and {data.minDays} for the LSTM.</p>}
        <div className="divide-y divide-slate-100">{data.places.filter((p) => p.days > 0).map((p) => (
          <div key={p.id} className="py-3 grid grid-cols-1 sm:grid-cols-[230px_1fr_190px] gap-x-4 gap-y-2 items-center">
            <span className="flex items-center gap-2 min-w-0"><span className="text-sm font-semibold text-slate-900 truncate" title={p.name}>{p.name}</span><Sample show={p.is_sample} /></span>
            <span className="flex gap-0.5 h-5" role="img" aria-label={`${p.days} days recorded`}>{months.map((m) => { const n = p.months[m] || 0; return <span key={m} title={`${day(`${m}-01`, { month: 'short', year: 'numeric' })}: ${n} days`} className="flex-1 rounded-sm bg-slate-100 flex items-end overflow-hidden"><span className={`w-full ${p.is_sample ? 'bg-slate-300' : 'bg-low'}`} style={{ height: `${Math.min(n / 28, 1) * 100}%` }} /></span>; })}</span>
            <span className="text-sm tnum sm:text-right text-slate-600">{p.enough ? <span className="font-semibold text-slate-900">{num(p.days)} days</span> : <span className="font-semibold text-moderate">{p.days} of {data.minDays} days</span>}{p.last && `, to ${day(p.last, { day: 'numeric', month: 'short' })}`}</span>
          </div>))}</div>
        {data.places.some((p) => p.days) && data.places.some((p) => !p.days) && <p className="text-sm text-slate-600 tnum">{data.places.filter((p) => !p.days).length} more places have no visitor counts yet.</p>}
      </section>}
    </div>
  );
};

const AdminData = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'visitors';
  return <div className="page"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="h1">Data</h1><Segs label="Data type" value={tab} onChange={(t) => setParams({ tab: t })} options={[['visitors', 'Visitors'], ['calendar', 'Festivals'], ['tours', 'Tours']]} /></div>
    {tab === 'calendar' ? <AdminCalendar /> : tab === 'tours' ? <AdminTours /> : <Visitors />}</div>;
};
export default AdminData;
