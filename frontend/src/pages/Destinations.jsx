import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import DestinationCard from '../components/DestinationCard';
import TypeRail from '../components/TypeRail';
import { Loading, Note, Segs } from '../components/ui';
import { LEVEL, day, live, order, useGet } from '../lib/crowd';

const PAGE = 24;

const Destinations = () => {
  const [params, setParams] = useSearchParams();
  const { data, error, loading } = useGet('/destinations');
  const get = (k) => params.get(k) || '';
  const [q, setQ] = useState(get('search'));
  useEffect(() => setQ(params.get('search') || ''), [params]);
  const set = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const all = data?.destinations || [];
  const dates = all.find((p) => p.forecast.length)?.forecast.map((f) => f.date) || [];
  const date = dates.includes(get('date')) ? get('date') : dates[0];
  const on = (p) => p.forecast.find((f) => f.date === date);

  const level = (p) => (live(p, on(p)) || on(p))?.level;
  const known = dates.length > 0 || all.some((p) => p.now);

  const fits = (p, skip) => {
    const w = get('search').toLowerCase();
    return (!w || `${p.name} ${p.district} ${p.description} ${p.category}`.toLowerCase().includes(w)) && (skip === 'category' || !get('category') || p.category === get('category'))
      && (skip === 'district' || !get('district') || p.district === get('district')) && (skip === 'level' || !get('level') || level(p) === get('level'));
  };
  const without = (k) => all.filter((p) => fits(p, k));          // so every filter shows what it would give
  const shown = all.filter((p) => fits(p)).sort((a, b) => order(a, on(a)) - order(b, on(b)));
  const [more, setMore] = useState({ key: '', n: PAGE });
  const key = params.toString();
  const limit = more.key === key ? more.n : PAGE;
  const byDistrict = without('district'), byLevel = without('level');

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1">Places</h1>
        <div className="flex flex-wrap gap-3 w-full sm:w-auto">
          <label className="relative flex-1 sm:w-72"><span className="sr-only">Search</span><Search className="w-4 h-4 absolute left-4 top-4 text-slate-500" /><input value={q} onChange={(e) => { setQ(e.target.value); set('search', e.target.value.trim()); }} placeholder="Search places" className="field !pl-11 !rounded-full" /></label>
          <select aria-label="District" value={get('district')} onChange={(e) => set('district', e.target.value)} className="field !w-auto max-w-[180px] !rounded-full font-semibold"><option value="">All districts</option>{(data?.districts || []).map((c) => <option key={c} value={c}>{c} ({byDistrict.filter((p) => p.district === c).length})</option>)}</select>
          {dates.length > 0 && <select aria-label="Day" value={date || ''} onChange={(e) => set('date', e.target.value)} className="field !w-auto !rounded-full font-semibold">{dates.map((d, i) => <option key={d} value={d}>{i ? day(d) : `Today, ${day(d, { day: 'numeric', month: 'short' })}`}</option>)}</select>}
        </div></div>
      <TypeRail places={without('category')} value={get('category')} onChange={(v) => set('category', v)} />
      {known && <div className="flex"><Segs label="Crowd level" value={get('level')} onChange={(v) => set('level', v)} options={[['', 'All', byLevel.length], ...Object.keys(LEVEL).map((k) => [k, LEVEL[k].word, byLevel.filter((p) => level(p) === k).length])]} /></div>}
      <Note>{error}</Note>
      {loading ? <Loading /> : shown.length ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-8">{shown.slice(0, limit).map((p) => <DestinationCard key={p._id} destination={p} date={date} />)}</div>
        : !error && <div className="card text-center space-y-4 py-14"><p className="h2">No places match</p><button className="btn" type="button" onClick={() => setParams({})}>Clear filters</button></div>}
      {!loading && shown.length > limit && <button type="button" className="btn-2 mx-auto flex" onClick={() => setMore({ key, n: limit + PAGE })}>Show more <span className="tnum">({shown.length - limit} left)</span></button>}
    </div>
  );
};
export default Destinations;
