import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Download, LogOut, Trash2 } from 'lucide-react';
import { Note } from '../components/ui';
import WhatWeStore from '../components/WhatWeStore';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { CITIES, TYPES } from '../lib/types';
import { download, errorText } from '../lib/crowd';


const Profile = () => {
  const { user, updateProfile, logout } = useAuth();
  const navigate = useNavigate();
  const likes = user.likes || [];
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', contactName: user.contactName || '', contactPhone: user.contactPhone || '', password: '' });
  const [msg, setMsg] = useState({});
  const [leaving, setLeaving] = useState(null);
  const put = (e) => { setMsg({}); setForm({ ...form, [e.target.name]: e.target.value }); };
  const save = async (values, where) => { try { await updateProfile(values); setMsg({ where, ok: 'Saved' }); return true; } catch (x) { setMsg({ where, bad: errorText(x) }); return false; } };
  const submit = async (e) => {
    e.preventDefault();
    const { password, ...rest } = form;
    if (await save(password ? form : rest, 'you')) setForm({ ...form, password: '' });
  };
  const flip = (t) => save({ likes: likes.includes(t) ? likes.filter((x) => x !== t) : [...likes, t] }, 'likes');
  const leave = async (e) => { e.preventDefault(); try { await api.delete('/users/me', { data: { password: leaving } }); logout(); navigate('/'); } catch (x) { setMsg({ where: 'data', bad: errorText(x) }); } };
  const Msg = ({ at }) => msg.where === at ? <><Note>{msg.bad}</Note><Note kind="ok">{msg.ok}</Note></> : null;
  return (
    <div className="page">
      <header className="flex flex-wrap items-center gap-4"><span className="w-16 h-16 rounded-full bg-action text-white grid place-items-center text-2xl font-extrabold">{user.name[0]}</span><div className="min-w-0 flex-1"><h1 className="h1 truncate">{user.name}</h1><p className="text-sm text-slate-500 truncate">{user.email}</p></div><button type="button" className="btn-2 lg:!hidden" onClick={() => { logout(); navigate('/'); }}><LogOut className="w-4 h-4" />Sign out</button></header>

      {user.role === 'tourist' && <section className="card space-y-5">
        <div className="flex items-center justify-between min-h-[24px]"><h2 className="h2">What do you like?</h2><Msg at="likes" /></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{Object.entries(TYPES).map(([t, [I, , tint]]) => { const on = likes.includes(t); return <button key={t} type="button" aria-pressed={on} onClick={() => flip(t)} className={`relative rounded-3xl p-5 text-left transition ${on ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} style={on ? { background: `linear-gradient(145deg, ${tint}, ${tint}c8)` } : undefined}>{on && <span className="pop absolute top-4 right-4 w-6 h-6 rounded-full bg-white text-[#0f172a] grid place-items-center"><Check className="w-4 h-4" /></span>}<I className="w-8 h-8" strokeWidth={1.6} /><span className="block mt-3 text-sm font-bold">{t}</span></button>; })}</div>
        <label className="block max-w-xs"><span className="label">I start from</span><select className="field" value={user.home || ''} onChange={(e) => save({ home: e.target.value }, 'likes')}><option value="">Not set</option>{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></label>
      </section>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={submit} className="card space-y-4"><h2 className="h2">Your details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label><span className="label">Name</span><input name="name" required maxLength={60} value={form.name} onChange={put} className="field" /></label>
            <label><span className="label">Phone</span><input name="phone" type="tel" maxLength={20} value={form.phone} onChange={put} className="field" /></label>
            <label><span className="label">Emergency contact</span><input name="contactName" maxLength={60} value={form.contactName} onChange={put} className="field" /></label>
            <label><span className="label">Their phone</span><input name="contactPhone" type="tel" maxLength={20} value={form.contactPhone} onChange={put} className="field" /></label>
            <label className="sm:col-span-2"><span className="label">New password (leave empty to keep yours)</span><input name="password" type="password" minLength={6} autoComplete="new-password" value={form.password} onChange={put} className="field" /></label>
          </div><Msg at="you" /><button type="submit" className="btn">Save</button></form>
        <section className="card space-y-4"><h2 className="h2">Your data</h2><WhatWeStore />
          <div className="flex flex-wrap gap-2"><button type="button" className="btn-2" onClick={() => download('/users/export', 'my-smart-tourism-data.json').catch((x) => setMsg({ where: 'data', bad: errorText(x) }))}><Download className="w-4 h-4" />Download my data</button>{leaving === null && <button type="button" className="btn-2 !text-high" onClick={() => { setMsg({}); setLeaving(''); }}><Trash2 className="w-4 h-4" />Delete my account</button>}</div>
          {leaving !== null && <form onSubmit={leave} className="space-y-3 rise"><p className="text-sm text-slate-700">This removes your account, trips and SOS history for good. Reports and ratings stay without your name.</p><label className="block"><span className="label">Your password</span><input type="password" required autoComplete="current-password" value={leaving} onChange={(e) => setLeaving(e.target.value)} className="field" /></label><div className="flex gap-2"><button type="submit" className="btn !bg-[#be123c]">Delete for good</button><button type="button" className="btn-2" onClick={() => setLeaving(null)}>Keep it</button></div></form>}
          <Msg at="data" /></section>
      </div>
    </div>
  );
};
export default Profile;
