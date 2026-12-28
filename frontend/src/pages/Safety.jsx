import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambulance, Building2, Flame, Info, MapPin, MapPinOff, MessageSquare, Phone, ShieldAlert, Shield } from 'lucide-react';
import { Note } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { errorText, useGet, when } from '../lib/crowd';

const NUMBERS = [['112', 'Any emergency', ShieldAlert], ['108', 'Ambulance', Ambulance], ['100', 'Police', Shield], ['101', 'Fire', Flame], ['1363', 'Tourist helpline', Info]];
const TYPES = { overcrowding: 'Overcrowding', medical: 'Medical', theft: 'Theft', 'lost person': 'Lost person', 'unsafe area': 'Unsafe area', other: 'Other' };
const HOLD = 1500;
const STATUS = { new: 'Sent', reviewing: 'Being checked', resolved: 'Resolved', rejected: 'Closed' };

const where = () => new Promise((yes, no) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => yes({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => no(new Error('Location is blocked. Turn it on in your browser, or switch sharing off.')), { timeout: 10000, enableHighAccuracy: true }) : no(new Error('This device cannot share location.'))));

const Sos = () => {
  const { user } = useAuth();
  const [share, setShare] = useState(false);
  const [held, setHeld] = useState(false);
  const [sent, setSent] = useState(null);
  const [msg, setMsg] = useState('');
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const fire = async () => {
    setHeld(false); setMsg('');
    let spot = null;
    if (share) { try { spot = await where(); } catch (e) { setMsg(`${e.message} Alert sent without it.`); } }
    try {
      await api.post('/sos', { shareLocation: !!spot, ...(spot || {}) });
      setSent({ spot });
    } catch (e) { setMsg(`${errorText(e)} Call 112 now.`); }
  };
  const start = () => { if (held) return; setHeld(true); timer.current = setTimeout(fire, HOLD); };
  const stop = () => { clearTimeout(timer.current); setHeld(false); };
  const text = `I need help.${sent?.spot ? ` I am here: https://maps.google.com/?q=${sent.spot.latitude},${sent.spot.longitude}` : ''}`;
  const C = 2 * Math.PI * 92;
  return (
    <section className="card flex flex-col items-center text-center gap-5">
      {user ? <button type="button" aria-label="Hold for one and a half seconds to send an SOS alert" onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }} onKeyUp={stop} className="relative w-52 h-52 rounded-full select-none touch-none">
        <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="none" stroke="rgb(var(--slate-200))" strokeWidth="8" /><circle cx="100" cy="100" r="92" fill="none" stroke="rgb(var(--high))" strokeWidth="8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={held ? 0 : C} style={{ transition: held ? `stroke-dashoffset ${HOLD}ms linear` : 'stroke-dashoffset .2s' }} /></svg>
        <span className={`absolute inset-5 rounded-full bg-[#be123c] text-white grid place-content-center transition-transform ${held ? 'scale-95' : ''}`}><span className="text-4xl font-extrabold">SOS</span><span className="text-sm font-semibold">Press and hold</span></span>
      </button> : <Link to="/login?redirect=/safety" className="btn">Sign in to use SOS</Link>}
      {user && <button type="button" role="switch" aria-checked={share} onClick={() => setShare(!share)} className="flex items-center gap-3 min-h-[44px] text-sm font-semibold text-slate-700">
        {share ? <MapPin className="w-5 h-5 text-low" /> : <MapPinOff className="w-5 h-5 text-slate-400" />}Share my location: {share ? 'on' : 'off'}
        <span className={`w-11 h-6 rounded-full p-0.5 transition-colors ${share ? 'bg-action' : 'bg-slate-300'}`}><span className={`block w-5 h-5 rounded-full bg-white transition-transform ${share ? 'translate-x-5' : ''}`} /></span></button>}
      <p className="text-xs text-slate-500 max-w-xs">Goes to this app’s tourism desk: your name{share ? ', phone and location' : ' and phone'}. It does not call the police. For urgent help, call 112.</p>
      <Note>{msg}</Note>
      {sent && <div className="rise space-y-3 w-full" role="status"><p className="font-bold text-low">Tourism desk alerted{sent.spot ? ' with your location' : ''}</p>
        <a href="tel:112" className="btn w-full !bg-[#be123c]"><Phone className="w-4 h-4" />Call 112</a>
        {user.contactPhone ? <a href={`sms:${user.contactPhone.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(text)}`} className="btn-2 w-full"><MessageSquare className="w-4 h-4" />Text {user.contactName || 'my contact'}</a> : <Link to="/profile" className="btn-2 w-full">Add an emergency contact</Link>}</div>}
    </section>
  );
};

const Report = () => {
  const { user } = useAuth();
  const { data } = useGet('/destinations');
  const mine = useGet(user ? '/incidents/mine' : null);
  const [form, setForm] = useState({ type: '', destination: '', details: '' });
  const [msg, setMsg] = useState({});
  const send = async (e) => {
    e.preventDefault();
    if (!form.type) return setMsg({ bad: 'Choose what happened' });
    try { await api.post('/incidents', form); setMsg({ ok: 'Report sent' }); setForm({ type: '', destination: '', details: '' }); mine.reload(); } catch (x) { setMsg({ bad: errorText(x) }); }
    return undefined;
  };
  return (
    <section className="card space-y-4"><h2 className="h2">Report a problem</h2>
      {!user ? <Link to="/login?redirect=/safety" className="btn-2">Sign in to report</Link> : <form onSubmit={send} className="space-y-3">
        <div className="flex flex-wrap gap-2">{Object.entries(TYPES).map(([k, t]) => <button key={k} type="button" aria-pressed={form.type === k} onClick={() => setForm({ ...form, type: k })} className={`seg ${form.type === k ? 'seg-on' : 'bg-slate-100'}`}>{t}</button>)}</div>
        <select required aria-label="Where?" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} className="field"><option value="">Where?</option>{[...(data?.destinations || [])].sort((a, b) => a.name.localeCompare(b.name)).map((d) => <option key={d._id} value={d._id}>{d.name}, {d.district}</option>)}</select>
        <textarea required maxLength={1000} rows={3} aria-label="What happened?" placeholder="What happened?" value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} className="field" />
        <Note>{msg.bad}</Note><Note kind="ok">{msg.ok}</Note><button className="btn">Send report</button></form>}
      {mine.data?.incidents.length > 0 && <ul className="divide-y divide-slate-100">{mine.data.incidents.slice(0, 4).map((i) => <li key={i.id} className="py-2.5 flex justify-between gap-3 text-sm"><span className="min-w-0"><span className="block font-semibold text-slate-900 truncate">{TYPES[i.type]}, {i.place}</span><span className="text-slate-500">{when(i.created_at)}</span></span><span className="font-semibold text-slate-600 shrink-0">{STATUS[i.status]}</span></li>)}</ul>}
    </section>
  );
};

const Safety = () => (
  <div className="page"><h1 className="h1">Get help</h1>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">{NUMBERS.map(([n, t, I], i) => <a key={n} href={`tel:${n}`} className={`card !p-5 flex items-center gap-4 transition-colors ${i ? 'hover:bg-slate-100' : 'col-span-2 sm:col-span-1 !bg-[#be123c] text-white hover:!bg-[#9f1239]'}`}><I className={`w-7 h-7 shrink-0 ${i ? 'text-brand-600' : ''}`} strokeWidth={1.8} /><span><span className={`block text-2xl font-extrabold tnum ${i ? 'text-slate-900' : ''}`}>{n}</span><span className={`block text-xs ${i ? 'text-slate-500' : ''}`}>{t}</span></span></a>)}</div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"><div className="space-y-6"><Sos />
      <div className="grid grid-cols-2 gap-3">{[['hospital', 'Hospitals near me', Building2], ['police+station', 'Police near me', Shield]].map(([q, t, I]) => <a key={q} href={`https://www.google.com/maps/search/${q}+near+me`} target="_blank" rel="noreferrer" className="btn-2 !min-h-[56px]"><I className="w-5 h-5" />{t}</a>)}</div></div><Report /></div>
  </div>
);
export default Safety;
