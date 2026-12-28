import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Route } from 'lucide-react';
import DestinationCard from '../components/DestinationCard';
import Photo from '../components/Photo';
import { Loading, Note } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/crowd';
import { CITIES, kmFrom } from '../lib/types';

// A road out of your city. Each saved place stands at its real straight-line distance.
const Road = ({ list, hot, setHot }) => {
  const far = Math.max(...list.map((x) => x.km), 1);
  const step = far > 400 ? 200 : far > 150 ? 100 : far > 60 ? 50 : 20;
  const top = Math.ceil(far / step) * step;
  const rows = [];                                       // photos that would touch move to another row
  const spots = [...list].sort((a, b) => a.km - b.km).map((x) => { const at = 4 + (x.km / top) * 90; let r = 0; while (rows[r] != null && at - rows[r] < 9) r += 1; rows[r] = at; return { ...x, at, r }; });
  const h = rows.length * 76;
  return (
    <div className="overflow-x-auto no-bar"><div className="relative min-w-[620px]" style={{ height: h + 44 }}>
      <div className="absolute inset-x-0 h-3 rounded-full bg-slate-200 grow" style={{ top: h }} />
      {Array.from({ length: top / step + 1 }, (_, i) => <span key={i} className="absolute text-[11px] font-semibold text-slate-500 tnum -translate-x-1/2 whitespace-nowrap" style={{ left: `${4 + (i * step * 90) / top}%`, top: h + 20 }}>{i * step} km</span>)}
      {spots.map((x) => <Link key={x.p._id} to={`/destinations/${x.p._id}`} aria-label={`${x.p.name}, ${Math.round(x.km)} km`} title={`${x.p.name}, ${Math.round(x.km)} km`} onMouseEnter={() => setHot(x.p._id)} onMouseLeave={() => setHot('')} className="absolute -translate-x-1/2 flex flex-col items-center" style={{ left: `${x.at}%`, top: h - (x.r + 1) * 76 + 8, height: (x.r + 1) * 76, zIndex: hot === x.p._id ? 5 : rows.length - x.r }}>
        <span className={`pop block w-14 h-14 rounded-full overflow-hidden ring-4 transition ${hot === x.p._id ? 'ring-brand-600 scale-110' : 'ring-surface'}`}><Photo p={x.p} className="w-full h-full" icon="w-6 h-6" /></span><span className="flex-1 w-0.5 bg-slate-300" /><span className="absolute -bottom-0 w-3 h-3 rounded-full bg-brand-600 ring-2 ring-surface" /></Link>)}
    </div></div>
  );
};

const Favorites = () => {
  const { user } = useAuth();
  const { data, error, reload } = useGet('/users/favorites');
  const [city, setCity] = useState(user.home || 'Salem');
  const [hot, setHot] = useState('');
  if (!data) return <div className="page"><h1 className="h1">Saved</h1>{error ? <Note>{error}</Note> : <Loading />}</div>;
  const list = data.favorites.map((p) => ({ p, km: kmFrom(CITIES[city], p) })).sort((a, b) => a.km - b.km);
  if (!list.length) return <div className="page"><h1 className="h1">Saved</h1><section className="card text-center py-16 space-y-4"><Heart className="w-14 h-14 mx-auto text-high" strokeWidth={1.4} /><p className="h2">Tap the heart on a place to keep it here</p><Link to="/destinations" className="btn">Find places</Link></section></div>;
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1">Saved</h1><Link to={`/trips?places=${list.slice(0, 6).map((x) => x.p._id).join(',')}`} className="btn"><Route className="w-4 h-4" />Plan a trip with these</Link></div>
      <section className="card space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="h2">How far are they?</h2><label className="flex items-center gap-2 text-sm font-semibold text-slate-600">From<select value={city} onChange={(e) => setCity(e.target.value)} className="field !w-auto !min-h-[44px] !rounded-full font-bold">{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></label></div>
        <Road list={list} hot={hot} setHot={setHot} /><p className="text-xs text-slate-500">Straight line. The road is longer.</p></section>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">{list.map(({ p, km }) => <div key={p._id} onMouseEnter={() => setHot(p._id)} onMouseLeave={() => setHot('')} className={`transition-opacity ${hot && hot !== p._id ? 'opacity-50' : ''}`}><DestinationCard destination={p} note={`${Math.round(km)} km`} onFavoriteChange={reload} /></div>)}</div>
    </div>
  );
};
export default Favorites;
