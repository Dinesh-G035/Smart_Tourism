import React, { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, MapPin, TriangleAlert, Users } from 'lucide-react';
import { Loading, Note } from '../components/ui';
import api from '../services/api';
import { LEVEL, errorText, useGet } from '../lib/crowd';
import { ago, device, here, whoSaid } from '../lib/tap';

const CHOICES = [['low', 'கூட்டம் இல்லை', CheckCircle2], ['moderate', 'கூட்டம் கூடுகிறது', Users], ['high', 'அதிக கூட்டம்', TriangleAlert]];

// Opened by the QR code at a place. No account. Staff open it with their own link and need no location.
const Now = () => {
  const { id } = useParams();
  const staff = new URLSearchParams(useLocation().hash.slice(1)).get('staff');
  const { data, error } = useGet(`/destinations/${id}`);
  const [busy, setBusy] = useState('');
  const [sent, setSent] = useState(null);
  const [msg, setMsg] = useState('');
  const d = data?.destination;
  const send = async (level) => {
    setBusy(level); setMsg('');
    try {
      const spot = staff ? { staff } : await here();
      const r = await api.post(`/destinations/${id}/taps`, { level, device: device(), ...spot });
      setSent({ level, said: r.data.taps });
    } catch (e) { setMsg(e.response || e.isAxiosError ? errorText(e) : e.message); }
    setBusy('');
  };
  if (error) return <div className="page !max-w-lg"><Note>{error}</Note><Link to="/destinations" className="btn-2">All places</Link></div>;
  if (!d) return <div className="page !max-w-lg"><Loading /></div>;
  return (
    <div className="page !max-w-lg">
      <header className="space-y-1">
        <p className="flex items-center gap-1 text-sm font-semibold text-slate-500"><MapPin className="w-4 h-4 shrink-0" />{d.name}{staff && ', staff'}</p>
        <h1 className="h1">How busy is it now?</h1>
        <p lang="ta" className="text-slate-600">இங்கு இப்போது கூட்டம் எப்படி உள்ளது?</p>
      </header>
      {sent ? (
        <section className="card rise space-y-4" role="status">
          <p className="h2 flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-low" />Thank you. You said {LEVEL[sent.level].word}.</p>
          {sent.said && <div><p className={`text-4xl font-extrabold tracking-tight ${LEVEL[sent.said.level].text}`}>{LEVEL[sent.said.level].word}</p><p className="text-sm text-slate-600">{whoSaid(sent.said)}, {ago(sent.said.at)}</p></div>}
          <div className="flex flex-wrap gap-2"><Link to={`/destinations/${id}`} className="btn">About this place</Link><button type="button" className="btn-2" onClick={() => setSent(null)}>{staff ? 'Answer again' : 'Change my answer'}</button></div>
        </section>
      ) : <>
        <div className="grid gap-3">{CHOICES.map(([k, ta, Icon]) => (
          <button key={k} type="button" disabled={!!busy} onClick={() => send(k)} className="card !p-5 flex items-center gap-4 text-left hover:bg-slate-100 transition-colors">
            <Icon className={`w-9 h-9 shrink-0 ${LEVEL[k].text}`} aria-hidden="true" />
            <span><span className={`block text-2xl font-extrabold ${LEVEL[k].text}`}>{busy === k ? 'Sending…' : LEVEL[k].word}</span><span lang="ta" className="block text-sm text-slate-600">{ta}</span></span>
          </button>))}</div>
        <Note>{msg}</Note>
        {!staff && <p className="text-sm text-slate-500">Your phone asks for your location, only to check that you are here. We do not save it.</p>}
      </>}
    </div>
  );
};
export default Now;
