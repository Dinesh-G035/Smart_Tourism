import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AttributionControl, LngLatBounds, Map as Street, Marker, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl';
import worker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { House, Mountain, Navigation, Play, Square } from 'lucide-react';
import Photo from './Photo';
import { Note } from './ui';
import api from '../services/api';
import { day } from '../lib/crowd';
import { GUESS, clock, dayTone } from '../lib/trip';
import useDark from '../lib/useDark';

setWorkerUrl(worker);

// Streets: OpenFreeMap. Hills: the open Terrain Tiles on AWS. Both are free and need no key.
const STYLE = (dark) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'liberty'}`;
const HILLS = { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a>' };
const SOUTH_INDIA = [[72, 5.5], [85, 17]];
const SIDE = -3;                                             // keep left: the way there and the way back are both visible
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const spot = (p) => [p.longitude, p.latitude];
const box = (pts) => pts.reduce((b, p) => b.extend(p), new LngLatBounds(pts[0], pts[0]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Every journey of the trip in order: its road, its day and its times in minutes since the first midnight
const journeys = (trip, stops, home, legs) => {
  const ends = [home, ...stops.map(spot), home], moves = trip.days.flatMap((d, n) => d.moves.filter((m) => m.kind === 'travel').map((m) => ({ to: m.to, start: n * 1440 + m.start, end: n * 1440 + m.end })));
  return ends.slice(1).map((b, i) => {
    const a = ends[i], stop = stops[i], mine = moves.filter((m) => (stop ? m.to === stop.id : m.to == null)), road = legs?.[i];
    return a && b && { stop, n: stop ? stop.n : trip.days.length - 1, real: !!road, path: [a, ...(road || []), b], start: mine[0]?.start, end: mine[mine.length - 1]?.end };
  }).filter(Boolean);
};

const TripMap = ({ trip, stops, at, picked, onAt, card, nearby }) => {
  const dark = useDark(), holder = useRef(null), map = useRef(null), bus = useRef(null), run = useRef(0), quiet = useRef(false);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [roads, setRoads] = useState(null);
  const [only, setOnly] = useState(null), [playing, setPlaying] = useState(false), [hills, setHills] = useState(false), [pins, setPins] = useState([]), [looks, setLooks] = useState({});
  const key = `${trip.from}:${stops.map((s) => s.id).join()}`;
  const legs = useMemo(() => journeys(trip, stops, roads?.home, roads?.legs), [trip, roads]);       // eslint-disable-line react-hooks/exhaustive-deps
  const now = stops.find((s) => s.id === at);

  useEffect(() => {
    let on = true;
    setRoads(null); setOnly(null);
    api.post('/planner/roads', { from: trip.from, stops: stops.map((s) => s.id) }).then((r) => on && setRoads(r.data)).catch(() => on && setRoads({ home: null, legs: null }));
    return () => { on = false; };
  }, [key]);                                                 // eslint-disable-line react-hooks/exhaustive-deps

  // the map itself, drawn again when the theme changes
  useEffect(() => {
    let m;
    try {
      m = new Street({ container: holder.current, style: STYLE(dark), bounds: box(stops.map(spot)), fitBoundsOptions: { padding: 80, maxZoom: 11 }, maxBounds: SOUTH_INDIA, maxPitch: 70, cooperativeGestures: true, attributionControl: false });
    } catch { setFailed(true); return undefined; }           // no WebGL
    map.current = m;
    if (import.meta.env.DEV) window.__map = m;               // for checking pin positions
    m.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    m.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    m.on('error', () => { if (!m.isStyleLoaded() && !m.getStyle()) setFailed(true); });
    m.on('dragstart', () => halt());
    m.on('load', () => {
      m.addSource('hills', HILLS); m.addSource('hills3d', HILLS);
      const under = m.getStyle().layers.find((l) => /^(waterway|tunnel|road|highway)/.test(l.id))?.id;
      m.addLayer({ id: 'hills', type: 'hillshade', source: 'hills', paint: { 'hillshade-exaggeration': dark ? .35 : .3, 'hillshade-shadow-color': dark ? '#000000' : '#3f5b4c', 'hillshade-highlight-color': dark ? '#33415c' : '#ffffff' } }, under);
      // the dark street style is very dim: lift the land and the names
      if (dark) { m.setPaintProperty('background', 'background-color', '#111a2b'); m.getStyle().layers.forEach((l) => { if (l.id.startsWith('place_')) m.setPaintProperty(l.id, 'text-color', '#cbd5e1'); if (/^highway_(minor|major_inner|motorway_inner)/.test(l.id)) m.setPaintProperty(l.id, 'line-color', '#3b4a66'); if (l.id === 'water' || l.id === 'waterway') m.setPaintProperty(l.id, l.type === 'fill' ? 'fill-color' : 'line-color', '#1d3a5f'); }); }
      if (m.getContainer().clientWidth < 640) holder.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');      // small screens: behind the i button
      setFailed(false); setReady(true);
    });
    return () => { run.current += 1; bus.current = null; setPlaying(false); setReady(false); setHills(false); m.remove(); map.current = null; };
  }, [dark]);                                                // eslint-disable-line react-hooks/exhaustive-deps

  const look = useCallback((pts, more = {}) => {
    const m = map.current;
    if (m && pts.length) m.fitBounds(box(pts), { padding: { top: 100, right: m.getContainer().clientWidth > 600 ? 70 : 100, left: 70, bottom: m.getContainer().clientWidth > 900 ? 190 : 50 }, maxZoom: 13, duration: still() ? 0 : 900, ...more });
  }, []);
  const wide = useCallback((more) => look([...legs.flatMap((l) => l.path), ...stops.map(spot)], { pitch: 0, bearing: 0, ...more }), [legs, stops, look]);

  // the roads, one colour for each day; a road we do not know is a dashed straight line
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !roads) return;
    const line = (l) => ({ type: 'Feature', properties: { n: l.n, real: l.real, tone: dayTone(l.n, dark) }, geometry: { type: 'LineString', coordinates: l.path } });
    const data = { type: 'FeatureCollection', features: legs.map(line) };
    const dots = { type: 'FeatureCollection', features: stops.map((s) => ({ type: 'Feature', properties: { n: s.n, tone: dayTone(s.n, dark) }, geometry: { type: 'Point', coordinates: spot(s) } })) };
    if (m.getSource('trip')) { m.getSource('trip').setData(data); m.getSource('dots').setData(dots); } else {
      m.addSource('trip', { type: 'geojson', data }); m.addSource('dots', { type: 'geojson', data: dots });
      const round = { 'line-cap': 'round', 'line-join': 'round' };
      m.addLayer({ id: 'trip-edge', type: 'line', source: 'trip', filter: ['get', 'real'], layout: round, paint: { 'line-color': dark ? '#0b111e' : '#ffffff', 'line-width': 9, 'line-offset': SIDE } });
      m.addLayer({ id: 'trip-road', type: 'line', source: 'trip', filter: ['get', 'real'], layout: round, paint: { 'line-color': ['get', 'tone'], 'line-width': 5, 'line-offset': SIDE } });
      m.addLayer({ id: 'trip-guess', type: 'line', source: 'trip', filter: ['!', ['get', 'real']], paint: { 'line-color': ['get', 'tone'], 'line-width': 3, 'line-dasharray': [2, 2] } });
      m.addLayer({ id: 'trip-dots', type: 'circle', source: 'dots', paint: { 'circle-radius': 5, 'circle-color': ['get', 'tone'], 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' } });
    }
    wide();
  }, [ready, roads, legs]);                                  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!ready || !m?.getLayer('trip-road')) return;
    const show = only == null ? 1 : ['case', ['==', ['get', 'n'], only], 1, .15];
    ['trip-edge', 'trip-road', 'trip-guess'].forEach((id) => m.setPaintProperty(id, 'line-opacity', show));
    m.setPaintProperty('trip-dots', 'circle-opacity', show); m.setPaintProperty('trip-dots', 'circle-stroke-opacity', show);
  }, [ready, only, legs]);

  // Every pin points at the real spot of its place and never moves away from it. Where there is no room for a photo
  // the stop is a numbered dot, and stops at almost the same spot share one pin until you zoom in
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return undefined;
    const made = stops.map((s, i) => ({ s, i, at: spot(s) })), home = roads?.home;
    if (home) made.push({ home: true, at: home });
    made.forEach((p) => { p.el = document.createElement('div'); p.el.className = 'trip-pin'; p.el.dataset.at = JSON.stringify(p.at); p.marker = new Marker({ element: p.el }).setLngLat(p.at).addTo(m); });
    setPins(made);
    return () => { made.forEach((p) => p.marker.remove()); setPins([]); };
  }, [ready, key, roads]);                                   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current;
    if (!m || !pins.length) return undefined;
    const place = () => {
      const seen = pins.filter((p) => !p.home && (only == null || p.s.n === only)).map((p) => ({ p, xy: m.project(p.at) })).sort((a, b) => (b.p.s.id === at) - (a.p.s.id === at) || a.p.i - b.p.i);
      const groups = [];
      seen.forEach((x) => { const g = groups.find((y) => Math.hypot(y.xy.x - x.xy.x, y.xy.y - x.xy.y) < 26); if (g) g.all.push(x.p); else groups.push({ ...x, all: [x.p] }); });
      const taken = groups.map((g) => [g.xy.x - 12, g.xy.y - 12, g.xy.x + 12, g.xy.y + 12, g]), hits = (r, me) => taken.some((t) => t[4] !== me && r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
      const next = {};
      groups.forEach((g) => { const r = [g.xy.x - 28, g.xy.y - 68, g.xy.x + 28, g.xy.y - 4, g], photo = g.p.s.id === at || !hits(r, g); if (photo) taken.push(r); next[g.p.i] = `${photo ? 'photo' : 'dot'}:${g.all.map((p) => p.i + 1).sort((a, b) => a - b).join('·')}`; });
      setLooks((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    pins.forEach((p) => { p.el.style.zIndex = p.s?.id === at ? 4 : p.home ? 1 : 2; });
    m.on('move', place); place();
    return () => m.off('move', place);
  }, [pins, only, at]);
  const near = (p) => { const ids = looks[p.i].split(':')[1].split('·').map((x) => stops[x - 1]); halt(); if (ids.length > 1 && at === p.s.id) look(ids.map(spot), { maxZoom: 15 }); else onAt(p.s.id); };

  // other places close by: small rings, with their name on a tap
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !nearby) return undefined;
    const data = { type: 'FeatureCollection', features: nearby.map((p) => ({ type: 'Feature', properties: { name: p.name, crowd: GUESS[p.crowd.level] }, geometry: { type: 'Point', coordinates: spot(p) } })) };
    if (m.getSource('near')) m.getSource('near').setData(data); else {
      m.addSource('near', { type: 'geojson', data });
      m.addLayer({ id: 'near', type: 'circle', source: 'near', paint: { 'circle-radius': 6, 'circle-color': dark ? '#0b111e' : '#ffffff', 'circle-stroke-width': 3, 'circle-stroke-color': dark ? '#cbd5e1' : '#475569' } }, m.getLayer('trip-edge') ? 'trip-edge' : undefined);
      const tip = new Popup({ closeButton: false, offset: 12, className: 'trip-tip' });
      const tell = (e) => { const f = e.features[0], el = document.createElement('span'); el.textContent = `${f.properties.name} · ${f.properties.crowd}`; tip.setLngLat(f.geometry.coordinates).setDOMContent(el).addTo(m); m.getCanvas().style.cursor = 'pointer'; };
      m.on('mouseenter', 'near', tell); m.on('click', 'near', tell); m.on('mouseleave', 'near', () => { m.getCanvas().style.cursor = ''; tip.remove(); });
    }
    return undefined;
  }, [ready, nearby]);                                       // eslint-disable-line react-hooks/exhaustive-deps

  // a stop chosen on the clock below: go there
  useEffect(() => {
    const m = map.current, s = stops.find((x) => x.id === picked);
    if (!ready || !s || playing || quiet.current) { quiet.current = false; return; }
    if (only != null && s.n !== only) setOnly(null);
    m.easeTo({ center: spot(s), zoom: Math.max(m.getZoom(), 12), padding: { top: 60, left: 0, right: 0, bottom: 60 }, duration: still() ? 0 : 800 });
  }, [picked]);                                              // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (n) => {
    halt(); setOnly(n);
    if (n == null) { wide(); return; }
    const mine = stops.filter((s) => s.n === n), first = mine[0];
    if (at !== first.id) { quiet.current = picked !== first.id; onAt(first.id); }      // show that day's first stop, without zooming in on it
    look([...mine.map(spot), ...legs.filter((l) => l.n === n && l.stop && l.stop !== first).flatMap((l) => l.path)], hills ? { pitch: 60 } : {});
  };
  const relief = () => {
    const m = map.current, on = !hills;
    m.setTerrain(on ? { source: 'hills3d', exaggeration: 1.6 } : null);
    m.easeTo({ pitch: on ? 62 : 0, bearing: on ? -15 : 0, duration: still() ? 0 : 900 }); setHills(on);
  };

  function halt() { run.current += 1; bus.current?.remove(); bus.current = null; setPlaying(false); }
  // Drive the trip: the clock on the bus runs, and each stop lights up on arrival
  const play = async () => {
    if (playing) { halt(); return; }
    halt();
    const mine = run.current, live = () => mine === run.current && map.current, calm = still();
    const el = document.createElement('div'); el.className = 'trip-bus'; el.innerHTML = '<b></b>';
    setOnly(null); setPlaying(true);
    bus.current = new Marker({ element: el, anchor: 'bottom', offset: [0, -8] }).setLngLat(legs[0].path[0]).addTo(map.current);
    for (const l of legs) {
      if (!live()) return;
      look(l.path, { maxZoom: 12 });
      const far = [0]; for (let i = 1; i < l.path.length; i += 1) far.push(far[i - 1] + Math.hypot(l.path[i][0] - l.path[i - 1][0], l.path[i][1] - l.path[i - 1][1]));
      const whole = far[far.length - 1] || 1, ms = calm ? 0 : 1100 + Math.min(2400, whole * 1300);
      const put = (f) => { const d = f * whole; let i = far.findIndex((x) => x >= d); if (i < 1) i = 1; const g = (d - far[i - 1]) / ((far[i] - far[i - 1]) || 1), [a, b] = [l.path[i - 1], l.path[i]]; bus.current.setLngLat([a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g]); el.firstChild.textContent = l.start == null ? '' : clock((l.start + (l.end - l.start) * f) % 1440); };
      put(0); await wait(calm ? 300 : 700);
      if (ms) await new Promise((done) => { const t0 = performance.now(); const step = (t) => { if (!live()) { done(); return; } const f = Math.min(1, Math.max(0, (t - t0) / ms)); put(f); if (f < 1) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
      if (!live()) return;
      put(1); if (l.stop) onAt(l.stop.id);
      await wait(calm ? 1200 : 700);
    }
    if (!live()) return;
    halt(); wide();
  };

  // the same journey in Google Maps, for driving it. Google takes nine stops between the two ends
  const route = legs.filter((l) => only == null || l.n === only), ends = route.length ? [route[0].path[0], ...route.map((l) => l.path[l.path.length - 1])] : [], ll = (p) => `${p[1]},${p[0]}`;
  const google = ends.length > 1 && ends.length <= 11 && `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${ll(ends[0])}&destination=${ll(ends[ends.length - 1])}${ends.length > 2 ? `&waypoints=${ends.slice(1, -1).map(ll).join('%7C')}` : ''}`;
  const chip = (on) => `inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${on ? 'bg-slate-900 text-surface' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
  return (
    <section className="card !p-3 sm:!p-4 space-y-3 print:hidden" aria-label="Map of your trip">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto no-bar" role="group" aria-label="Show a day">
          {trip.days.length > 1 && <button type="button" aria-pressed={only == null} onClick={() => choose(null)} className={chip(only == null)}>Whole trip</button>}
          {trip.days.map((d, n) => stops.some((s) => s.n === n) && <button key={d.date} type="button" aria-pressed={only === n} onClick={() => choose(n)} className={chip(only === n)}><span className="w-3 h-3 rounded-full ring-2 ring-surface" style={{ background: dayTone(n, dark) }} />{day(d.date, { weekday: 'short', day: 'numeric' })}</button>)}</div>
        {!failed && <div className="flex gap-2"><button type="button" className="btn-2" aria-pressed={hills} disabled={!ready} onClick={relief}><Mountain className="w-4 h-4" />3D</button>
          <button type="button" className="btn-2" disabled={!ready || !roads} onClick={play}>{playing ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}{playing ? 'Stop' : 'Play trip'}</button>
          {google && <a className="btn-2" href={google} target="_blank" rel="noreferrer" title="Open in Google Maps" aria-label="Open in Google Maps"><Navigation className="w-4 h-4" /><span className="hidden sm:inline">Google Maps</span></a>}</div>}
      </div>
      <div className="relative">
        {failed ? <Note>The map could not load. Your days are below.</Note> : <div ref={holder} data-ready={ready && !!roads} className="trip-map h-[380px] lg:h-[540px] rounded-[20px] overflow-hidden bg-slate-100" />}
        {now && <div key={now.id} className={`${failed ? '' : 'lg:absolute lg:left-4 lg:bottom-12 xl:bottom-4 lg:max-w-[600px]'} max-lg:mt-3 fade`}>{card}</div>}
      </div>
      {pins.map((p) => { const [look1, label] = (looks[p.i] || ':').split(':'), on = at === p.s?.id; return (p.home || label) && createPortal(
        p.home ? <span className="absolute -translate-x-1/2 -translate-y-1/2 grid place-items-center w-9 h-9 rounded-full bg-slate-900 text-surface ring-4 ring-white shadow-lg" title={trip.from}><House className="w-4 h-4" /></span>
          : <button type="button" aria-label={`${p.i + 1}. ${p.s.name}, ${clock(p.s.start)}`} aria-pressed={on} title={label.includes('·') ? `Stops ${label.replaceAll('·', ', ')}` : p.s.name} onClick={() => near(p)} className={`trip-${look1}`} style={{ '--tone': dayTone(p.s.n), zIndex: on ? 3 : 1 }}>
            {look1 === 'photo' && <Photo p={p.s} eager className="w-full h-full rounded-full" icon="w-5 h-5" />}<b>{label.split('·').length > 3 ? `${label.split('·').length} stops` : label}</b></button>, p.el, p.home ? 'home' : p.s.id); })}
      <span className="sr-only" aria-live="polite">{playing && now ? now.name : ''}</span>
    </section>
  );
};
export default TripMap;
