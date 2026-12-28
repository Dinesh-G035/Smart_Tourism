import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, Line } from 'react-chartjs-2';
import { Download, Flag, RefreshCw, ShieldAlert, Star, TriangleAlert, Users } from 'lucide-react';
import { axes, css } from '../components/chart';
import KnownPlaces from '../components/KnownPlaces';
import Goals from '../components/Goals';
import { Count, Help, Loading, Note, Sample } from '../components/ui';
import api from '../services/api';
import { LEVEL, clip, day, download, errorText, num, pct, useGet, when } from '../lib/crowd';
import useDark from '../lib/useDark';

const LABEL = { low: 'Calm', moderate: 'Filling up', high: 'Crowded' };

const Errors = ({ m, metric }) => {
  const rows = [['LSTM', m.lstm], ['Same day last week', m.last_week], ['Same day last year', m.last_year]].filter((r) => r[1]);
  const best = Math.min(...rows.map((r) => r[1][metric])), top = Math.max(...rows.map((r) => r[1][metric]), metric === 'mape' ? 15 : 0);
  return <div className="space-y-4">{rows.map(([k, v]) => <div key={k}><div className="flex justify-between text-sm"><span className="text-slate-700">{k}{v[metric] === best && <span className="ml-2 text-xs font-bold text-low">Best</span>}</span><span className="font-bold tnum text-slate-900">{metric === 'mape' ? `${v.mape.toFixed(1)}%` : num(Math.round(v[metric]))}</span></div><div className="relative h-3 rounded-full bg-slate-100 mt-1.5">{metric === 'mape' && <span title="Goal: under 15%" className="absolute z-10 -top-1 h-5 w-0.5 bg-slate-900" style={{ left: `${(15 / top) * 100}%` }} />}<div className={`h-3 rounded-full grow ${v[metric] === best ? 'bg-low' : 'bg-slate-400'}`} style={{ width: `${(v[metric] / top) * 100}%` }} /></div></div>)}</div>;
};

const AdminDashboard = () => {
  const { data, error, reload } = useGet('/admin/overview');
  const [cell, setCell] = useState(null);
  const [level, setLevel] = useState('');
  const [msg, setMsg] = useState('');
  const [metric, setMetric] = useState('mape');
  useDark();
  const running = data?.lastRun?.status === 'running';
  useEffect(() => { if (!running) return undefined; const t = setInterval(reload, 3000); return () => clearInterval(t); }, [running, reload]);
  if (!data) return <div className="page"><h1 className="h1">Overview</h1>{error ? <Note>{error}</Note> : <Loading h="h-96" />}</div>;

  const { places, model, counts, realChecks = [] } = data;
  const ranked = [...places].filter((p) => p.forecast.length).sort((a, b) => Math.max(...b.forecast.map(pct)) - Math.max(...a.forecast.map(pct)));
  const dates = ranked[0]?.forecast.map((f) => f.date) || [];
  const busy = ranked.filter((p) => p.forecast.some((f) => f.level === 'high')).length;
  const place = ranked.find((p) => p._id === cell?.id) || ranked[0];
  const trace = place && model?.trace?.[place._id];
  const train = async () => { setMsg(''); try { await api.post('/admin/train'); setTimeout(reload, 600); } catch (e) { setMsg(errorText(e)); } };

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="h1">Overview</h1><button type="button" onClick={() => download('/reports/forecast.csv', 'forecast.csv').catch((e) => setMsg(errorText(e)))} className="btn-2"><Download className="w-4 h-4" />Forecast CSV</button></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[['Open SOS alerts', counts.sos, '/admin/reports?tab=sos', ShieldAlert, counts.sos > 0], ['Problems to check', counts.incidents, '/admin/reports?tab=incidents', Flag], ['Ratings to review', counts.feedback, '/admin/reports?tab=feedback', Star], ...(dates.length ? [] : [['Tourists', counts.tourists, '/admin/users', Users]])].map(([t, n, to, Icon, hot]) => <Link key={t} to={to} className="card !p-5 sm:!p-6 hover:bg-slate-100 transition-colors"><span className={`w-10 h-10 grid place-items-center rounded-2xl ${hot ? 'bg-high text-surface' : 'bg-brand-50 text-brand-600'}`}><Icon className="w-5 h-5" /></span><span className={`block mt-4 text-4xl font-extrabold tnum ${hot ? 'text-high' : 'text-slate-900'}`}><Count n={n} /></span><span className="text-sm text-slate-600">{t}</span></Link>)}
        {dates.length > 0 && <button type="button" aria-pressed={level === 'high'} onClick={() => setLevel(level === 'high' ? '' : 'high')} className={`card !p-5 sm:!p-6 text-left hover:bg-slate-100 transition-colors ${level === 'high' ? '!bg-slate-100' : ''}`}><span className="w-10 h-10 grid place-items-center rounded-2xl bg-brand-50 text-brand-600"><TriangleAlert className="w-5 h-5" /></span><span className="block mt-4 text-4xl font-extrabold tnum text-slate-900"><Count n={busy} /></span><span className="text-sm text-slate-600">Places crowded in {dates.length} days</span></button>}
      </div>

      <KnownPlaces places={places} yearly={data.yearly || []} />

      {ranked.length > 0 && <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="h2 flex items-center gap-2">Where will crowds build? <Sample show={ranked.some((p) => p.forecast[0].is_sample)} /></h2>
          <div className="flex gap-1">{Object.keys(LEVEL).map((k) => <button key={k} type="button" aria-pressed={level === k} onClick={() => setLevel(level === k ? '' : k)} className={`flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-sm font-semibold ${level === k ? 'bg-slate-200 text-slate-900' : 'text-slate-600 hover:bg-slate-100'}`}><span className="w-3 h-3 rounded" style={{ background: LEVEL[k].css, opacity: k === 'low' ? 0.35 : 1 }} />{LEVEL[k].word}</button>)}</div></div>
        <div className="overflow-x-auto"><table className="w-full border-separate border-spacing-1 text-xs tnum">
          <thead><tr><th className="text-left font-semibold text-slate-500">% of capacity</th>{dates.map((d) => <th key={d} className="font-semibold text-slate-500 min-w-[40px]"><span className="block">{day(d, { weekday: 'narrow' })}</span>{day(d, { day: 'numeric' })}</th>)}</tr></thead>
          <tbody>{ranked.map((p) => <tr key={p._id}><th className="text-left font-semibold text-slate-700 pr-2 sticky left-0 bg-surface max-w-[110px] sm:max-w-[210px] truncate" title={p.name}><button type="button" onClick={() => setCell({ id: p._id })} className={`truncate max-w-full min-h-[32px] ${place._id === p._id ? 'text-brand-600' : ''}`}>{p.name}</button></th>
            {p.forecast.map((f) => { const off = level && f.level !== level; return <td key={f.date} className="p-0"><button type="button" onClick={() => setCell({ id: p._id, date: f.date })} title={`${p.name}, ${day(f.date)}: ${num(f.predicted_count)} visitors`} aria-label={`${p.name}, ${day(f.date)}: ${LABEL[f.level] || ''} ${pct(f)} percent`} className="w-full h-8 rounded-md font-bold transition-opacity" style={f.level ? { background: f.level === 'low' ? 'rgb(var(--low) / .14)' : LEVEL[f.level].css, color: f.level === 'low' ? LEVEL.low.css : 'rgb(var(--surface))', opacity: off ? 0.12 : 1 } : { background: 'rgb(var(--slate-100))' }}>{pct(f) ?? '–'}</button></td>; })}</tr>)}</tbody>
        </table></div>
      </section>}

      {trace && <section className="card"><h2 className="h2 flex flex-wrap items-center gap-2">Did the forecast match? <span className="text-slate-500 font-semibold">{clip(place.name)}</span><Sample show={model.any_sample} /></h2>
        <div className="flex gap-5 text-sm text-slate-600 mt-1"><span className="flex items-center gap-1.5"><span className="w-4 h-1 rounded bg-slate-400" />Actual</span><span className="flex items-center gap-1.5"><span className="w-4 h-1 rounded bg-brand-600" />Predicted</span></div>
        <div className="h-64 mt-3"><Line aria-label="Actual and predicted visitors" data={{ labels: trace.map((t) => day(t.date, { day: 'numeric', month: 'short' })), datasets: [{ label: 'Actual', data: trace.map((t) => t.actual), borderColor: css('slate-400'), backgroundColor: css('slate-400'), pointRadius: 0, borderWidth: 2.5, tension: 0.3 }, { label: 'Predicted', data: trace.map((t) => t.predicted), borderColor: css('brand-600'), backgroundColor: css('brand-600'), pointRadius: 0, borderWidth: 2.5, tension: 0.3 }] }} options={axes()} /></div></section>}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><h2 className="text-2xl font-extrabold text-slate-900">How good is the model?</h2><div className="flex flex-wrap items-center gap-2">
        <div className="segs">{['mape', 'mae', 'rmse'].map((k) => <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)} className={`seg uppercase ${metric === k ? 'seg-on' : ''}`}>{k}</button>)}</div>
        <Help>How far off the forecast was on days the model never trained on. Lower is better. MAPE is a percentage. MAE and RMSE are visitors per day. The black line is the goal, 15% MAPE.</Help>
        <button type="button" onClick={train} disabled={running} className="btn whitespace-nowrap !px-4"><RefreshCw className="w-4 h-4" />{running ? 'Training…' : 'Train again'}</button></div></div>
      <Note>{msg || (data.lastRun?.status === 'failed' ? `Last training failed: ${data.lastRun.error}` : '')}</Note>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {realChecks.map((r) => <section key={r.name} className="card space-y-4"><h3 className="h2 flex items-center justify-between">{r.name}<Help>{r.source}, {r.period[0].slice(0, 4)} to {r.period[1].slice(0, 4)}. This checks the method. It does not show accuracy in Tamil Nadu.</Help></h3><Errors m={r} metric={metric} /><p className="text-xs text-slate-500">Real daily visitors, {r.lstm.n} test days</p></section>)}
        {model && <section className="card space-y-4"><h3 className="h2 flex items-center gap-2">Tamil Nadu places <Sample show={model.any_sample} /></h3><Errors m={model} metric={metric} /><p className="text-xs text-slate-500">Trained {when(data.trainedAt)}</p></section>}
        {model?.by_horizon && <section className="card space-y-3"><h3 className="h2 flex items-center gap-2">Worse further ahead? <Sample show={model.any_sample} /></h3><div className="h-52"><Bar aria-label="Error by days ahead" data={{ labels: Object.keys(model.by_horizon).map((h) => `${h} day${h === '1' ? '' : 's'}`), datasets: [{ label: metric.toUpperCase(), data: Object.values(model.by_horizon).map((x) => x[metric]), backgroundColor: css('slate-400'), borderRadius: 8, maxBarThickness: 48 }] }} options={axes()} /></div></section>}
        <Goals model={model} speed={data.speed} suggestions={data.suggestions} />
      </div>
    </div>
  );
};
export default AdminDashboard;
