import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPinned, TriangleAlert, X } from 'lucide-react';
import TamilNaduMap from '../components/TamilNaduMap';
import MyTrips from '../components/MyTrips';
import DayStrip from '../components/DayStrip';
import Photo from '../components/Photo';
import TypeRail from '../components/TypeRail';
import { PlaceChip, Loading, Note, Sample, Segs } from '../components/ui';
import { TYPES } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { LEVEL, day, live, num, order, useGet } from '../lib/crowd';
import { ago, whoSaid } from '../lib/tap';

const TouristDashboard = () => {
  const { user } = useAuth();
  const { data, error, reload } = useGet('/destinations');
  useEffect(() => {          // people may have answered while this tab was in the background
    const back = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);
  const [date, setDate] = useState('');
  const [filter, setFilter] = useState('');
  const [picked, setPicked] = useState('');
  const [type, setType] = useState('');
  const [district, setDistrict] = useState('');
  const [more, setMore] = useState(60);
  const places = data?.destinations;
  if (!places) return <div className="page"><h1 className="h1">Crowd map</h1>{error ? <Note>{error}</Note> : <Loading h="h-96" />}</div>;

  const dates = places.find((p) => p.forecast.length)?.forecast.map((f) => f.date) || [];
  const on = date || dates[0];
  const at = (p) => p.forecast.find((f) => f.date === on);
  const level = (p) => (live(p, at(p)) || at(p))?.level;
  const known = dates.length > 0 || places.some((p) => p.now);
  const saved = new Set(user.favorites);
  const byLevel = (p, k) => !k || (k === 'saved' ? saved.has(p._id) : level(p) === k);
  const here = (p) => !district || p.district === district;
  const kind = (p) => !type || p.category === type;
  const match = (p) => byLevel(p, filter) && here(p) && kind(p);
  const list = places.filter(match).sort((a, b) => order(a, at(a)) - order(b, at(b)));
  const place = list.find((p) => p._id === picked) || list[0];
  const warned = places.filter((p) => saved.has(p._id) && (p.alerts.length || p.forecast.some((f) => f.level === 'high')));
  const area = places.filter((p) => here(p) && kind(p));       // each filter's counts follow the other filters
  const inDistrict = {};
  places.filter((p) => byLevel(p, filter) && kind(p)).forEach((p) => { inDistrict[p.district] = (inDistrict[p.district] || 0) + 1; });
  const reset = () => { setFilter(''); setType(''); setDistrict(''); setPicked(''); };
  const go = (d) => { setDistrict(d); setPicked(''); setMore(60); };

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1 flex items-center gap-2">{known ? 'Where is it calm?' : 'Places on the map'} <Sample show={places.some((p) => p.forecast[0]?.is_sample)} /></h1>
        <Segs label="Show" value={filter} onChange={(v) => { setFilter(v); setPicked(''); }} options={[['', 'All', area.length], ...(known ? Object.keys(LEVEL) : []).map((k) => [k, LEVEL[k].word, area.filter((p) => level(p) === k).length]), ['saved', 'Saved', area.filter((p) => saved.has(p._id)).length]]} /></div>
      {warned.length > 0 && <div className="flex flex-wrap gap-2">{warned.map((p) => {
        const f = p.forecast.find((x) => x.level === 'high');
        return <Link key={p._id} to={`/destinations/${p._id}${f ? `?date=${f.date}` : ''}`} className="btn-2"><TriangleAlert className="w-4 h-4 text-high" /><span className="max-w-[190px] truncate">{p.name}</span><span className="text-high">{p.alerts.length ? 'Safety alert' : `Crowded ${day(f.date, { weekday: 'short', day: 'numeric' })}`}</span></Link>;
      })}</div>}
      <TypeRail places={places.filter((p) => byLevel(p, filter) && here(p))} value={type} onChange={(v) => { setType(v); setPicked(''); }} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] grid-cols-[minmax(0,1fr)] gap-6 items-start">
        <section className="card !p-3 relative lg:sticky lg:top-[84px]">
          <TamilNaduMap places={places} date={on} selected={place?._id} onSelect={setPicked} dim={(p) => !match(p)} saved={saved} district={district} onDistrict={go} counts={inDistrict} />
          <label className="absolute left-5 top-5"><span className="sr-only">District</span><select value={district} onChange={(e) => go(e.target.value)} className="min-h-[44px] max-w-[190px] pl-4 pr-2 rounded-full bg-raised shadow-md text-sm font-bold text-slate-900"><option value="">All Tamil Nadu</option>{[...new Set(places.map((p) => p.district))].sort().map((d) => <option key={d} value={d}>{d} ({inDistrict[d] || 0})</option>)}</select></label>
          {district && <button type="button" aria-label="Show all of Tamil Nadu" onClick={() => go('')} className="absolute right-5 top-5 w-11 h-11 grid place-items-center rounded-full bg-raised shadow-md text-slate-900 pop"><X className="w-5 h-5" /></button>}
        </section>
        <div className="space-y-6">
          {place ? (
            <section key={place._id} className="card !p-3 fade">
              <Photo p={place} eager className="w-full h-44 rounded-2xl" icon="w-14 h-14" />
              <div className="p-3 space-y-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="h2 truncate" title={place.name}>{place.name}</h2><p className="text-sm text-slate-500">{place.district} · {TYPES[place.category]?.[1]}</p></div>{level(place) && <span className="pt-1.5 shrink-0"><PlaceChip p={place} f={at(place)} /></span>}</div>
                {live(place, at(place)) ? <p className="text-sm text-slate-600">{whoSaid(place.now)}, {ago(place.now.at)}</p> : at(place) && <p className="text-sm text-slate-600 tnum">about {num(at(place).predicted_count)} visitors, {day(on)}</p>}
                {place.forecast.length > 0 && <DayStrip days={place.forecast} value={on} onChange={setDate} />}
                <Link to={`/destinations/${place._id}${on ? `?date=${on}` : ''}`} className="btn w-full">Open<ArrowRight className="w-4 h-4" /></Link></div>
            </section>
          ) : <section className="card text-center space-y-4 py-12"><MapPinned className="w-10 h-10 mx-auto text-slate-400" /><p className="h2">No places here</p><button type="button" onClick={reset} className="btn">Show all</button></section>}
          {list.length > 1 && <section className="card !p-2 max-h-[360px] overflow-y-auto" aria-label="Places">{list.slice(0, more).map((p) => <button key={p._id} type="button" onClick={() => setPicked(p._id)} aria-pressed={p._id === place?._id} className={`w-full min-h-[60px] flex items-center gap-3 px-2.5 rounded-2xl text-left transition-colors ${p._id === place?._id ? 'bg-slate-100' : 'hover:bg-slate-100'}`}><Photo p={p} className="w-11 h-11 rounded-xl shrink-0" icon="w-5 h-5" /><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900 truncate">{p.name}</span><span className="block text-xs text-slate-500">{p.district}</span></span>{level(p) && <PlaceChip p={p} f={at(p)} />}</button>)}
            {list.length > more && <button type="button" className="btn-2 w-full mt-1" onClick={() => setMore(more + 60)}>Show more <span className="tnum">({list.length - more} left)</span></button>}</section>}
        </div>
      </div>
      <MyTrips />
    </div>
  );
};
export default TouristDashboard;
