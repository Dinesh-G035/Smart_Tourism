import React from 'react';
import { Check, X } from 'lucide-react';
import { Help, Sample } from './ui';
import { LEVEL } from '../lib/crowd';

// The targets from section IX of the paper, against what was measured. Track = scale, line = goal.
const Goals = ({ model, speed, suggestions }) => {
  const rows = [
    model && ['Forecast error, our places', model.lstm.mape, 15, 100, `${model.lstm.mape.toFixed(0)}%`, 'under 15%', model.any_sample],
    model?.crowd_level && ['Crowd level score', model.crowd_level.macro_f1, 0.85, 1, model.crowd_level.macro_f1.toFixed(2), '0.85 or more', model.any_sample, true],
    speed && ['Slowest 5% of pages', speed.p95, 3, 4, `${speed.p95.toFixed(2)} s`, 'under 3 s', false],
  ].filter(Boolean);
  const lv = model?.crowd_level;
  return (
    <>
      <section className={`card space-y-4 ${model ? '' : 'lg:col-span-2'}`}><h3 className="h2 flex items-center justify-between">Did we reach the goals?<Help>Goals come from the evaluation plan in the paper. Page speed covers the last {speed?.n || 0} requests since the server started.</Help></h3>
        {rows.map(([t, v, goal, top, text, want, sample, up]) => { const good = up ? v >= goal : v < goal; return <div key={t}><div className="flex justify-between gap-2 text-sm"><span className="flex flex-wrap items-center gap-x-2 text-slate-700">{t}<Sample show={sample} /></span><span className={`flex items-center gap-1 font-bold tnum ${good ? 'text-low' : 'text-high'}`}>{good ? <Check className="w-4 h-4" aria-label="Reached" /> : <X className="w-4 h-4" aria-label="Not reached" />}{text}</span></div>
          <div className="relative h-2.5 rounded-full bg-slate-100 mt-1.5"><div className={`h-2.5 rounded-full grow ${good ? 'bg-low' : 'bg-high'}`} style={{ width: `${Math.min((v / top) * 100, 100)}%` }} /><span className="absolute -top-1 h-[18px] w-0.5 bg-slate-900" style={{ left: `${(goal / top) * 100}%` }} /></div><p className="text-xs text-slate-500 mt-1">Goal: {want}</p></div>; })}
        <div className="flex justify-between gap-3 text-sm pt-1"><span className="text-slate-700">Suggestions tourists found useful<Help>Top-3: how often a useful place was in the first three. MRR: 1.0 means the first suggestion was the useful one.</Help></span>{suggestions.n ? <span className="font-bold tnum text-slate-900 text-right">Top-3 {Math.round(suggestions.top3 * 100)}% · MRR {suggestions.mrr.toFixed(2)}<span className="block text-xs font-medium text-slate-500">{suggestions.n} rated {suggestions.n > 1 ? 'lists' : 'list'}</span></span> : <span className="text-slate-500">No votes yet</span>}</div>
      </section>
      {lv && <section className="card space-y-4"><h3 className="h2 flex items-center gap-2">Where does it guess wrong? <Sample show={model.any_sample} /></h3>
        <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-1.5 text-center text-sm"><span className="text-xs text-slate-500 self-end text-left">Really was</span>{Object.values(LEVEL).map((l) => <span key={l.word} className={`text-xs font-bold ${l.text}`}>Said {l.word.toLowerCase()}</span>)}
          {Object.entries(LEVEL).map(([k, l], i) => { const sum = lv.confusion[i].reduce((a, b) => a + b, 0) || 1; return <React.Fragment key={k}><span className={`text-xs font-bold self-center text-left pr-2 ${l.text}`}>{l.word}</span>{lv.confusion[i].map((n, j) => <span key={j} title={`${n} days`} className="h-14 rounded-xl grid place-items-center font-bold tnum text-slate-900" style={{ background: `rgb(var(--${i === j ? 'low' : 'high'}) / ${(n / sum) * 0.35 + 0.04})` }}>{n}</span>)}</React.Fragment>; })}</div>
        {lv.per_level && <div className="grid grid-cols-3 gap-2 text-xs text-slate-600 tnum">{Object.entries(LEVEL).map(([k, l]) => <div key={k}><span className={`block font-bold ${l.text}`}>{l.word}</span>Precision {lv.per_level[k].precision.toFixed(2)}<br />Recall {lv.per_level[k].recall.toFixed(2)}<br />F1 {lv.per_level[k].f1.toFixed(2)}</div>)}</div>}
      </section>}
    </>
  );
};
export default Goals;
