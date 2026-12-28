import React from 'react';
import { ExternalLink } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { axes, css } from './chart';
import { num } from '../lib/crowd';

const Source = ({ r }) => <a className="inline-flex items-center gap-1 min-h-[40px] text-xs text-slate-500 underline hover:text-slate-900" target="_blank" rel="noreferrer" href={r.url}>{r.source}<ExternalLink className="w-3 h-3 shrink-0" /></a>;

// Published yearly totals: the place itself where they exist, otherwise its district.
const OfficialVisitors = ({ rows = [] }) => {
  const place = rows.filter((r) => r.scope === 'place');
  const shown = place.length ? place : rows;
  if (!shown.length) return null;
  const last = shown[shown.length - 1];
  return (
    <section className="card">
      <h2 className="h2">Real visitors in a year</h2>
      <p className="mt-2"><span className="text-3xl font-extrabold tnum text-slate-900">{num(last.count)}</span><span className="block text-sm text-slate-600">{last.scope === 'district' ? `The whole ${last.what}` : last.what}, {last.period}</span></p>
      {shown.length > 1 && <div className="h-36 mt-4"><Bar aria-label={`Official yearly visitors, ${last.what}`} data={{ labels: shown.map((r) => r.period), datasets: [{ label: 'Visitors', data: shown.map((r) => r.count), backgroundColor: css('brand-600'), borderRadius: 6, maxBarThickness: 48 }] }} options={axes()} /></div>}
      <Source r={last} />
    </section>
  );
};
export default OfficialVisitors;
