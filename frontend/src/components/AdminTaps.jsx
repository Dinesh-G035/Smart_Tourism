import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Printer } from 'lucide-react';
import { Help, Note } from './ui';
import api from '../services/api';
import { LEVEL, errorText, useGet, when } from '../lib/crowd';

const AdminTaps = ({ taps, set }) => {
  const { data } = useGet('/destinations');
  const links = useGet('/admin/staff-links');
  const [place, setPlace] = useState('');
  const [msg, setMsg] = useState({});
  const list = links.data?.links || [];
  const act = async (fn, done) => { setMsg({}); try { await fn(); await links.reload(); setMsg({ ok: done }); } catch (e) { setMsg({ bad: errorText(e) }); } };
  const copy = async (l) => {
    const url = `${window.location.origin}/now/${l.id}#staff=${l.code}`;
    try { await navigator.clipboard.writeText(url); setMsg({ ok: `Copied the staff link for ${l.place}` }); } catch { setMsg({ bad: `Copy this link: ${url}` }); }
  };
  const make = () => {
    if (list.some((l) => String(l.id) === place) && !window.confirm('This place already has a staff link. The old one will stop working. Make a new one?')) return;
    act(() => api.post(`/admin/staff-links/${place}`), 'Staff link ready');
  };
  return (
    <>
      <section className="card space-y-4">
        <div className="flex items-center justify-between"><h2 className="h2">Get answers from a place</h2><Help>Put the QR poster at the gate, with the site’s permission. Give the staff link to one person who works there. A staff answer needs no location and is shown first, so share it only with someone you trust.</Help></div>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 items-end">
          <label><span className="label">Place</span><select className="field" value={place} onChange={(e) => setPlace(e.target.value)}><option value="">Choose</option>{[...(data?.destinations || [])].sort((a, b) => a.name.localeCompare(b.name)).map((d) => <option key={d._id} value={d._id}>{d.name}, {d.district}</option>)}</select></label>
          {place ? <Link to={`/admin/poster/${place}`} className="btn"><Printer className="w-4 h-4" />QR poster</Link> : <button type="button" disabled className="btn"><Printer className="w-4 h-4" />QR poster</button>}
          <button type="button" className="btn-2" disabled={!place} onClick={make}>Make staff link</button>
        </div>
        <Note>{msg.bad}</Note><Note kind="ok">{msg.ok}</Note>
        {list.length > 0 && <ul className="divide-y divide-slate-100">{list.map((l) => <li key={l.id} className="py-2 flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-900">{l.place}</span><span className="flex gap-2"><button type="button" className="btn-2" onClick={() => copy(l)}><Copy className="w-4 h-4" />Copy staff link</button><button type="button" className="btn-2" onClick={() => act(() => api.delete(`/admin/staff-links/${l.id}`), 'Staff link ended')}>End</button></span></li>)}</ul>}
      </section>
      {taps.length ? <ul className="card !py-2 divide-y divide-slate-100">{taps.map((t) => (
        <li key={t.id} className={`py-3 flex flex-wrap items-center justify-between gap-3 ${t.status === 'removed' ? 'opacity-60' : ''}`}>
          <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900"><span className={LEVEL[t.level].text}>{LEVEL[t.level].word}</span>, {t.place}</span><span className="text-sm text-slate-500">{t.by === 'staff' ? 'Staff' : 'Visitor'}, {when(t.created_at)}</span></span>
          <button type="button" className="btn-2" onClick={() => set('taps', t.id, t.status === 'shown' ? 'removed' : 'shown')}>{t.status === 'shown' ? 'Remove' : 'Put back'}</button>
        </li>))}</ul> : <p className="rounded-xl bg-slate-100 text-slate-500 text-sm text-center py-6">No answers yet</p>}
    </>
  );
};
export default AdminTaps;
