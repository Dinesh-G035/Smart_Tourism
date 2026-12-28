import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import DestinationCard from '../components/DestinationCard';
import Photo from '../components/Photo';
import TripForm from '../components/TripForm';
import { Loading, Note, PlaceChip } from '../components/ui';
import { order, pct, useGet } from '../lib/crowd';
import { HEROES, TYPES, large } from '../lib/types';
import { ago } from '../lib/tap';
import { read, write } from '../lib/trip';
import { useAuth } from '../context/AuthContext';

const Home = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading } = useGet('/destinations');
  const [at, setAt] = useState(0);
  const places = data?.destinations || [];
  const calm = places.filter((p) => p.forecast[0]?.level === 'low' && !p.alerts.length).sort((a, b) => pct(a.forecast[0]) - pct(b.forecast[0])).slice(0, 5);
  const live = places.filter((p) => p.now).sort((a, b) => order(a) - order(b)).slice(0, 4);
  const views = HEROES.map((h) => places.find((p) => p.image === h)).filter(Boolean);
  const view = views[at];
  const shown = calm.length ? calm : places.filter((p) => p !== view).slice(0, 5);
  const n = (k) => places.filter((p) => p.category === k).length;
  return (
    <div>
      <section className="relative isolate bg-ink text-white">
        <div className="absolute inset-0 -z-10 overflow-hidden"><img key={at} src={large(HEROES[at])} alt="" className="w-full h-full object-cover fade" /><div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/30" /></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[600px] lg:min-h-[660px] flex flex-col justify-end gap-6 pb-6 sm:pb-8 pt-20">
          <h1 className="text-[40px] sm:text-6xl font-extrabold tracking-tight leading-[1.02] rise">See Tamil Nadu without the crowd.</h1>
          <TripForm key={user?.home || ''} start={{ ...read(new URLSearchParams(), user?.home), likes: user?.likes || [] }} places={places} onPlan={(a) => navigate(`/trips?${write(a)}`)} />
          <div className="flex flex-wrap items-end justify-between gap-5 min-h-[64px]">
            {view && <Link to={`/destinations/${view._id}`} className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold hover:underline"><MapPin className="w-4 h-4" />{view.name}<ArrowRight className="w-4 h-4" /></Link>}
            <div className="flex gap-2.5" role="group" aria-label="Choose the photo">{views.map((p, i) => <button key={p._id} type="button" aria-pressed={i === at} aria-label={p.name} title={p.name} onClick={() => setAt(i)} className={`w-14 h-14 rounded-2xl overflow-hidden transition ring-2 ring-offset-2 ring-offset-black/40 ${i === at ? 'ring-white' : 'ring-transparent opacity-75 hover:opacity-100'}`}><Photo p={p} className="w-full h-full" /></button>)}</div>
          </div>
        </div>
      </section>
      <div className="page !space-y-12">
        <Note>{error}</Note>
        {live.length > 0 && <section className="space-y-4"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Right now</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{live.map((p) => <Link key={p._id} to={`/destinations/${p._id}`} className="card !p-3 flex items-center gap-3 hover:bg-slate-100 transition-colors"><Photo p={p} className="w-16 h-16 rounded-2xl shrink-0" icon="w-6 h-6" /><span className="min-w-0"><span className="block text-sm font-bold text-slate-900 truncate">{p.name}</span><PlaceChip p={p} /><span className="block text-xs text-slate-500">{ago(p.now.at)}</span></span></Link>)}</div></section>}
        <section className="space-y-4"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Browse by type</h2>
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-x-2 gap-y-5">{Object.entries(TYPES).map(([k, [Icon, text, tint]]) => <Link key={k} to={`/destinations?category=${encodeURIComponent(k)}`} className="group text-center"><span className="mx-auto w-16 h-16 sm:w-20 sm:h-20 grid place-items-center rounded-full text-white transition-transform group-hover:-translate-y-1" style={{ background: `linear-gradient(145deg, ${tint}, ${tint}c0)` }}><Icon className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.6} /></span><span className="block mt-2 text-sm font-bold text-slate-900">{text}</span><span className="block text-xs text-slate-500 tnum">{loading ? ' ' : n(k)}</span></Link>)}</div></section>
        <section className="space-y-4"><div className="flex items-end justify-between gap-3"><h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{calm.length ? 'Calm today' : 'Places to see'}</h2><Link to="/destinations" className="inline-flex items-center gap-1 min-h-[40px] text-sm font-semibold text-brand-600">All {places.length || ''} places<ArrowRight className="w-4 h-4" /></Link></div>
          {loading ? <Loading /> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-7">{shown.map((p, i) => <div key={p._id} className={i ? '' : 'sm:col-span-2 lg:row-span-2'}><DestinationCard destination={p} tall={!i} /></div>)}</div>}</section>
      </div>
    </div>
  );
};
export default Home;
