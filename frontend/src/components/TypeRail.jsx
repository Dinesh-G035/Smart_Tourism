import React from 'react';
import { LayoutGrid } from 'lucide-react';
import { TYPES } from '../lib/types';

// One row of place types with counts. A type with nothing to show is left out.
const TypeRail = ({ places, value, onChange }) => {
  const n = {};
  places.forEach((p) => { n[p.category] = (n[p.category] || 0) + 1; });
  const item = (k, Icon, text, count) => { const on = value === k; return (
    <button key={k} type="button" aria-pressed={on} onClick={() => onChange(on ? '' : k)} className={`group shrink-0 min-w-[84px] flex flex-col items-center gap-1.5 pt-2 pb-2.5 border-b-2 transition-colors ${on ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'}`}>
      <Icon className="w-6 h-6" strokeWidth={1.7} /><span className="text-xs font-semibold whitespace-nowrap">{text} <span className="tnum font-medium opacity-75">{count}</span></span></button>); };
  return <div role="group" aria-label="Type of place" className="flex gap-3 overflow-x-auto no-bar">{item('', LayoutGrid, 'All', places.length)}{Object.entries(TYPES).filter(([k]) => n[k] || value === k).map(([k, [Icon, text]]) => item(k, Icon, text, n[k] || 0))}</div>;
};
export default TypeRail;
