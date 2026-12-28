import { Bus, Car, CarTaxiFront, User, Users, UsersRound } from 'lucide-react';
import { isoToday } from './crowd';

export const CROWDS = [['quiet', 'Quiet', User], ['some', 'Some people', Users], ['any', 'Any', UsersRound]];
export const RIDES = [['bus', 'Bus', Bus], ['taxi', 'Taxi', CarTaxiFront], ['own', 'Own car', Car]];
// One colour for each day, on the map and on the clock. The day is always written next to it
const TONES = [['#047857', '#34d399'], ['#1d4ed8', '#60a5fa'], ['#b45309', '#fbbf24'], ['#7c3aed', '#a78bfa'], ['#be123c', '#fb7185'], ['#0e7490', '#22d3ee'], ['#4d7c0f', '#a3e635']];
export const dayTone = (n, dark) => TONES[n % TONES.length][dark ? 1 : 0];
export const GUESS = { low: 'Likely calm', moderate: 'Some crowd', high: 'Likely crowded' };

const later = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const list = (v) => (v ? v.split(',').filter(Boolean) : []);
const num = (v, or) => (v == null || v === '' || Number.isNaN(+v) ? or : +v);

// Nobody can leave in the past: today starts at the next half hour, and late at night it becomes tomorrow
export const soon = (a) => {
  const d = new Date(), at = Math.ceil((d.getHours() * 60 + d.getMinutes()) / 30) * 30, two = (n) => String(n).padStart(2, '0');
  if (a.date !== isoToday() || a.time >= `${two(d.getHours())}:${two(d.getMinutes())}`) return a;
  return at < 1440 ? { ...a, time: `${two(Math.floor(at / 60))}:${two(at % 60)}` } : { ...a, date: later(1), time: '06:00' };
};

// The answers live in the address, so a trip can be shared, reloaded and reached with the back button.
export const read = (q, home) => soon({
  from: q.get('from') || home || 'Chennai', to: q.get('to') || '', date: q.get('date') || later(1), time: q.get('time') || '06:00', days: num(q.get('days'), 2), budget: num(q.get('budget'), 5000),
  crowd: q.get('crowd') || 'quiet', by: q.get('by') || 'bus', people: num(q.get('people'), 2), room: num(q.get('room'), 1700), likes: list(q.get('likes')), places: list(q.get('places')).map(Number), skip: list(q.get('skip')).map(Number), pick: num(q.get('pick'), 0),
});
export const write = (a) => new URLSearchParams(Object.entries(a).filter(([k, v]) => v !== '' && !(k === 'pick' && !v) && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : String(v)])).toString();
export const past = (d) => d < isoToday();
// To the nearest five minutes: road times are never more exact than that
export const span = (m) => { const r = Math.max(5, Math.round(m / 5) * 5), h = Math.floor(r / 60), x = r % 60; return h ? `${h} h${x ? ` ${x} m` : ''}` : `${x} min`; };
export const clock = (m) => new Date(2000, 0, 1, 0, m).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
