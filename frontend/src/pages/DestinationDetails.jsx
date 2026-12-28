import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock, ExternalLink, Navigation, Heart, MapPin, Star, ThumbsDown, ThumbsUp, Ticket, TriangleAlert, Route } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { axes, css } from '../components/chart';
import BusyNow from '../components/BusyNow';
import CrowdGround from '../components/CrowdGround';
import OfficialVisitors from '../components/OfficialVisitors';
import Photo from '../components/Photo';
import DayStrip from '../components/DayStrip';
import { Help, LevelChip, Loading, Note, PlaceChip, Sample } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { LEVEL, day, errorText, num, pct, useGet } from '../lib/crowd';
import { TYPES, large } from '../lib/types';
import useDark from '../lib/useDark';

const AREAS = ['public areas', 'accommodation', 'transport', 'restaurants'];

const Rate = ({ id }) => {
  const { user } = useAuth();
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState({});
  if (!user) return <Link to={`/login?redirect=/destinations/${id}`} className="btn-2">Sign in to rate</Link>;
  if (!form) return <><button type="button" className="btn-2" onClick={() => { setMsg({}); setForm({ area: AREAS[0], rating: 0, comment: '' }); }}>Rate cleanliness</button><Note kind="ok">{msg.ok}</Note></>;
  const send = async (e) => {
    e.preventDefault();
    if (!form.rating) return setMsg({ bad: 'Choose 1 to 5 stars' });
    try { await api.post(`/destinations/${id}/feedback`, form); setMsg({ ok: 'Sent for review' }); setForm(null); } catch (x) { setMsg({ bad: errorText(x) }); }
    return undefined;
  };
  return (
    <form onSubmit={send} className="space-y-3 rise">
      <select aria-label="What are you rating?" className="field capitalize" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
      <div className="flex">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} stars`} aria-pressed={form.rating === n} onClick={() => setForm({ ...form, rating: n })} className="p-2"><Star className={`w-6 h-6 ${n <= form.rating ? 'fill-current text-moderate' : 'text-slate-300'}`} /></button>)}</div>
      <input className="field" maxLength={500} aria-label="Comment" placeholder="Add a comment (optional)" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
      <Note>{msg.bad}</Note>
      <div className="flex gap-2"><button className="btn">Send</button><button type="button" className="btn-2" onClick={() => setForm(null)}>Cancel</button></div>
    </form>
  );
};

const DestinationDetails = () => {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, error } = useGet(`/destinations/${id}`);
  const { user, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  useDark();
  const d = data?.destination;
  const f = d?.forecast.find((x) => x.date === params.get('date')) || d?.forecast[0];
  const { data: alt, reload: again } = useGet(f ? `/destinations/${id}/alternatives?date=${f.date}` : null);
  const vote = (place, useful) => api.post(`/destinations/${id}/alternatives/vote`, { date: f.date, place, useful }).then(again).catch(() => {});
  const pick = (date) => setParams({ date }, { replace: true });

  if (error) return <div className="page"><Note>{error}</Note><Link to="/destinations" className="btn-2">All places</Link></div>;
  if (!d) return <div className="page"><Loading /><Loading /></div>;
  const saved = isFavorite(d._id);
  const event = data.events.find((e) => e.date === f?.date);
  const hist = data.history;
  const two = data.official.length > 0 || hist.length > 0;
  const facts = [[Clock, 'Open', d.openingInfo], [Ticket, 'Entry', d.entryFee], [CalendarDays, 'Best time', d.bestTimeToVisit]].filter((x) => x[2]);
  return (
    <div className="page">
      <header className="relative rounded-[32px] overflow-hidden bg-ink">
        <Photo p={d} src={large(d.image)} eager className="w-full h-[340px] sm:h-[440px]" icon="w-24 h-24" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30 pointer-events-none" />
        <Link to="/destinations" aria-label="All places" className="absolute top-4 left-4 w-11 h-11 grid place-items-center rounded-full bg-surface/90 text-slate-900"><ArrowLeft className="w-5 h-5" /></Link>
        <button type="button" aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save this place'} onClick={() => (user ? toggleFavorite(d._id) : navigate(`/login?redirect=/destinations/${id}`))} className="absolute top-4 right-4 w-11 h-11 grid place-items-center rounded-full bg-surface/90 text-slate-700 transition-transform hover:scale-110 active:scale-90"><Heart className={`w-5 h-5 ${saved ? 'fill-current text-high' : ''}`} /></button>
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-wrap items-end justify-between gap-4 text-white">
          <div className="min-w-0"><p className="flex items-center gap-1.5 text-sm font-semibold"><MapPin className="w-4 h-4" />{d.district} · {TYPES[d.category]?.[1]}</p><h1 className="mt-1 text-3xl sm:text-5xl font-extrabold tracking-tight max-w-3xl">{d.name}</h1></div>
          <div className="flex flex-wrap gap-2"><Link to={`/trips?to=place:${d._id}`} className="btn !rounded-full"><Route className="w-4 h-4" />Plan a trip here</Link><a className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-white text-[#0f172a] text-sm font-bold hover:bg-white/90" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}`}><Navigation className="w-4 h-4" />Directions</a></div></div>
      </header>
      {d.alerts.map((a) => <p key={a.id} role="alert" className={`card !py-4 flex items-center gap-3 font-semibold ${a.severity === 'info' ? 'text-slate-700' : 'text-high'}`}><TriangleAlert className="w-5 h-5 shrink-0" />{a.message}</p>)}


      <div className={facts.length ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6' : ''}>
        <div className="grid grid-cols-1 gap-6 content-start"><BusyNow id={id} />
          {!f && <p className="flex items-center gap-1 px-2 text-sm text-slate-500">No forecast yet<Help>A forecast needs daily visitor counts. Nobody has shared them for this place.</Help></p>}</div>
        {facts.length > 0 && <section className="card" aria-label="Before you go"><h2 className="h2 mb-2">Before you go</h2><dl className="divide-y divide-slate-100">{facts.map(([I, k, v]) => <div key={k} className="flex gap-4 py-4 last:pb-0"><span className="w-10 h-10 shrink-0 grid place-items-center rounded-2xl bg-brand-50 text-brand-600"><I className="w-5 h-5" /></span><div><dt className="text-xs text-slate-500">{k}</dt><dd className="text-sm font-semibold text-slate-900">{v}</dd></div></div>)}</dl></section>}
      </div>

      {f && <section className="card space-y-5">
        <div className="flex items-center justify-between"><h2 className="h2 flex items-center gap-2">How full will it be? <Sample show={f?.is_sample} />{f?.method === 'last_week' && <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">Rough estimate</span>}</h2><Help>{f?.method === 'last_week' && 'This place has little data, so this simply repeats the same day last week. '}One figure is 1% of the {num(d.capacity || 0)} people this place can take in a day. The number is an estimate from past visitors, holidays and weather. {d.capacityIsSample && 'The capacity is a sample figure too. '}It is less certain further ahead.{d.capacitySource && ` Capacity: ${d.capacitySource}.`}</Help></div>
        <>
          <DayStrip days={d.forecast} value={f.date} onChange={pick} events={data.events} />
          {f.level ? (
            <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6 items-center">
              <CrowdGround f={f} />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-500">{day(f.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                <p className={`text-5xl font-extrabold tracking-tight ${LEVEL[f.level].text}`}>{LEVEL[f.level].word}</p>
                <p className="text-slate-600 tnum">about {num(f.predicted_count)} visitors</p>
                {event && <p className="flex items-center gap-1.5 text-sm font-semibold text-moderate pt-2"><CalendarDays className="w-4 h-4" />{event.name}</p>}
              </div>
            </div>
          ) : <p className="text-slate-600">About {num(f.predicted_count)} visitors. This place has no capacity set yet.</p>}
        </>
      </section>}

      {f?.level && f.level !== 'low' && alt && (alt.dates.length > 0 || alt.places.length > 0) && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="h2">Calmer choices</h2>{user && <Link to="/profile" className="text-sm font-semibold text-brand-600 inline-flex items-center min-h-[40px]">{user.likes?.length ? `For you: ${user.likes.join(', ')}` : 'Tell us what you like'}</Link>}</div>
          {alt.dates.length > 0 && <div className="flex flex-wrap gap-2">{alt.dates.map((x) => <button key={x.date} type="button" className="btn-2" onClick={() => pick(x.date)}><CalendarDays className="w-4 h-4" />{day(x.date)}<LevelChip f={x} /></button>)}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">{alt.places.map((x) => (
            <div key={x.id} className="min-w-0"><Link to={`/destinations/${x.id}?date=${f.date}`} className="flex lg:block items-center gap-3 rounded-xl hover:bg-slate-100 p-2 transition-colors">
              <img src={x.image} alt="" className="w-20 lg:w-full aspect-[4/3] rounded-lg object-cover bg-slate-100" />
              <span className="block min-w-0 lg:mt-2"><span className="block text-sm font-bold text-slate-900 truncate" title={x.name}>{x.name}</span><LevelChip f={x} /><span className="block text-xs text-slate-500 tnum">{x.km} km from {alt.from === d.name ? 'here' : alt.from}</span><span className="block text-xs text-slate-500">{x.why}</span></span>
            </Link>
            {user && <span className="flex px-1" role="group" aria-label={`Is ${x.name} a useful suggestion?`}>{[[true, ThumbsUp, 'Useful'], [false, ThumbsDown, 'Not useful']].map(([v, I, t]) => <button key={t} type="button" aria-label={t} title={t} aria-pressed={alt.votes[x.id] === v} onClick={() => vote(x.id, v)} className={`w-10 h-10 grid place-items-center rounded-lg hover:bg-slate-100 ${alt.votes[x.id] === v ? 'text-brand-600' : 'text-slate-400'}`}><I className={`w-4 h-4 ${alt.votes[x.id] === v ? 'fill-current' : ''}`} /></button>)}</span>}
            </div>))}</div>
        </section>
      )}

      <div className={`grid grid-cols-1 gap-6 items-start ${two ? 'lg:grid-cols-2' : ''}`}>
        <div className={`grid grid-cols-1 gap-6 ${two ? '' : 'lg:grid-cols-2'}`}>
        <section className="card space-y-5"><h2 className="h2">About</h2>
          <p className="text-slate-700 leading-relaxed">{d.description}{d.infoUrl && <> <a className="text-xs text-slate-500 underline hover:text-slate-900" target="_blank" rel="noreferrer" href={d.infoUrl}>{d.infoUrl.includes('wikipedia') ? 'Wikipedia, CC BY-SA 4.0' : 'Wikidata'}</a></>}</p>
          {d.facilities.length > 0 && <div className="flex flex-wrap gap-2">{d.facilities.map((x) => <span key={x} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 text-slate-700">{x}</span>)}</div>}
          {d.imageCredit?.by && <p className="text-xs text-slate-500">Photo: <a className="underline hover:text-slate-900" target="_blank" rel="noreferrer" href={d.imageCredit.page}>{d.imageCredit.by}</a>, {d.imageCredit.license} (resized)</p>}
        </section>
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="h2 flex items-center gap-2">How clean is it? <Sample show={data.cleanliness.some((c) => c.is_sample)} /></h2>{!data.cleanliness.length && <span className="text-sm text-slate-500">No ratings yet</span>}</div>
          {data.cleanliness.map((c) => <div key={c.area} className="space-y-1"><div className="flex justify-between text-sm"><span className="capitalize text-slate-700">{c.area}</span><span className="font-bold tnum text-slate-900">{c.rating.toFixed(1)} / 5</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-low grow" style={{ width: `${c.rating * 20}%` }} /></div></div>)}
          {data.notes.slice(0, 2).map((n) => <p key={n.created_at + n.comment} className="text-sm text-slate-600">“{n.comment.replace('[Sample] ', '')}”</p>)}
          <Rate id={id} />
        </section>
        </div>
        {two && <div className="grid grid-cols-1 gap-6 content-start">
        <OfficialVisitors rows={data.official} />
        {hist.length > 0 && <section className="card"><h2 className="h2 flex items-center gap-2">Visitors in the last 4 weeks <Sample show={!!hist[0].is_sample} /></h2>
          <div className="h-56 mt-4"><Bar aria-label="Daily visitors in the last four weeks" data={{ labels: hist.map((h) => day(h.date, { day: 'numeric', month: 'short' })), datasets: [{ label: 'Visitors', data: hist.map((h) => h.count), backgroundColor: css('slate-400'), hoverBackgroundColor: css('brand-600'), borderRadius: 5 }] }} options={axes()} /></div></section>}
        </div>}
      </div>

      {data.nearby?.length > 0 && <section className="space-y-4"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Also nearby</h2>
        <div className="flex gap-4 overflow-x-auto no-bar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 lg:grid grid-cols-1 lg:grid-cols-6">{data.nearby.map((p) => <Link key={p._id} to={`/destinations/${p._id}`} className="lift block w-44 lg:w-auto shrink-0 min-w-0"><span className="block aspect-square rounded-3xl overflow-hidden"><Photo p={p} className="w-full h-full" /></span><span className="block mt-2 text-sm font-bold text-slate-900 truncate" title={p.name}>{p.name}</span><span className="block text-xs text-slate-500 tnum">{p.km} km away</span>{p.now && <PlaceChip p={p} />}</Link>)}</div></section>}
    </div>
  );
};
export default DestinationDetails;
