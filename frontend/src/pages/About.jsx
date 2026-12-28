import React, { useState } from 'react';
import { BellRing, CalendarDays, CloudRain, Ticket, Users } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { axes, css } from '../components/chart';
import { Help } from '../components/ui';
import { useGet } from '../lib/crowd';
import useDark from '../lib/useDark';

const STEPS = [
  ['Collect', 'Past visitors, holidays, weather', 'Daily visitor counts are checked for missing, negative and repeated rows before use.'],
  ['Predict', 'An LSTM reads the last 14 days', 'The network learns weekly, seasonal and holiday patterns, then estimates the next 14 days one day at a time.'],
  ['Compare', 'Expected visitors ÷ capacity', 'Each place has its own limits for “filling up” and “crowded”, set with the people who run it.'],
  ['Suggest', 'Calmer days and similar places', 'Suggestions balance what you like, how full a place will be and how far it is. Places with safety alerts are left out.'],
];
const Bars = ({ n, on }) => <g>{Array.from({ length: n }, (_, i) => <rect key={i} x={i * 11} y={46 - [18, 14, 20, 16, 24, 38, 44][i % 7]} width="7" height={[18, 14, 20, 16, 24, 38, 44][i % 7]} rx="3" fill={i < on ? 'rgb(var(--slate-400))' : 'rgb(var(--low))'} />)}</g>;

const About = () => {
  const [at, setAt] = useState(0);
  const { data } = useGet('/state');
  useDark();
  return (
    <div className="page">
      <h1 className="h1">How a forecast is made</h1>
      <section className="card">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {STEPS.map(([name, line], i) => (
            <button key={name} type="button" onClick={() => setAt(i)} aria-pressed={at === i} className={`rounded-2xl p-4 text-left transition-colors ${at === i ? 'bg-brand-50' : 'hover:bg-slate-100'}`}>
              <span className="h-20 flex items-center">
                {i === 0 && <span className="flex gap-3 text-slate-500"><Ticket /><CalendarDays /><CloudRain /></span>}
                {i === 1 && <svg viewBox="0 0 150 48" className="w-full max-w-[170px]" aria-hidden="true"><Bars n={14} on={10} /></svg>}
                {i === 2 && <span className="flex gap-1">{[1, 1, 1, 1, 0].map((f, k) => <Users key={k} className={f ? 'text-moderate' : 'text-slate-300'} />)}</span>}
                {i === 3 && <BellRing className="w-8 h-8 text-low" />}
              </span>
              <span className="block font-bold text-slate-900">{i + 1}. {name}</span>
              <span className="block text-sm text-slate-500">{line}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-slate-600 max-w-2xl rise" key={at}>{STEPS[at][2]}</p>
      </section>
      {data && <section className="card"><h2 className="h2 flex items-center justify-between">Tamil Nadu visits, in crore<Help>One crore is 10 million. Visits from India and abroad, counted by the state. <a className="underline" href={data.url} target="_blank" rel="noreferrer">{data.source}</a></Help></h2>
        <div className="h-56 mt-4"><Bar aria-label="Visits to Tamil Nadu by year, in crore" data={{ labels: data.years.map((y) => y.year), datasets: [{ label: 'Crore visits', data: data.years.map((y) => +((y.domestic + y.foreign) / 1e7).toFixed(1)), backgroundColor: css('brand-600'), borderRadius: 6, maxBarThickness: 56 }] }} options={axes()} /></div></section>}
      <p className="text-sm text-slate-500">Yearly visitor totals are official. Daily visitors are not published for these places, so a place shows a forecast only after someone who runs it shares daily counts.</p>
    </div>
  );
};
export default About;
