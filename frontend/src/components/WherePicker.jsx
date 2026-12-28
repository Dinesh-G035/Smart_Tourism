import React, { useId, useRef, useState } from 'react';
import { MapPin, Sparkles } from 'lucide-react';
import Photo from './Photo';

// "Anywhere", a district, or one place. Typing narrows the list; arrow keys and Enter work too.
const WherePicker = ({ value, onChange, places }) => {
  const [q, setQ] = useState(null);                     // null while not typing
  const [at, setAt] = useState(0);
  const id = useId();
  const box = useRef();
  const districts = [...new Set(places.map((p) => p.district))].sort();
  const name = value.startsWith('place:') ? places.find((p) => p._id === value.slice(6))?.name || '' : value || 'Anywhere good';
  const w = (q || '').trim().toLowerCase();
  const hits = q === null ? [] : [
    ...(w ? [] : [{ v: '', text: 'Anywhere good', sub: 'Let us choose' }]),
    ...districts.filter((d) => !w || d.toLowerCase().includes(w)).slice(0, w ? 4 : 40).map((d) => ({ v: d, text: d, sub: 'District' })),
    ...(w.length < 2 ? [] : places.filter((p) => p.name.toLowerCase().includes(w)).sort((a, b) => b.name.toLowerCase().startsWith(w) - a.name.toLowerCase().startsWith(w)).slice(0, 6).map((p) => ({ v: `place:${p._id}`, text: p.name, sub: p.district, p }))),
  ];
  const pick = (h) => { onChange(h.v); setQ(null); setAt(0); box.current.blur(); };
  const key = (e) => {
    if (e.key === 'Escape') { setQ(null); return; }
    if (q === null || !hits.length) return;
    if (e.key === 'Enter') { e.preventDefault(); pick(hits[at] || hits[0]); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; setAt(n); document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' }); }
  };
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setQ(null)}>
      <label className="cell"><span className="cell-label">To</span>
        <input ref={box} role="combobox" aria-expanded={hits.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={hits.length ? `${id}-${at}` : undefined} autoComplete="off" value={q ?? name} placeholder="District or place"
          onFocus={() => { setQ(''); setAt(0); }} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={key} className="cell-input truncate" /></label>
      {q !== null && <ul id={id} role="listbox" className="absolute z-40 left-0 top-full mt-2 w-full min-w-[270px] max-h-72 overflow-y-auto p-2 rounded-3xl bg-surface shadow-2xl rise text-left">
        {hits.map((h, i) => <li key={h.v || 'any'} id={`${id}-${i}`} role="option" aria-selected={i === at}><button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => pick(h)} className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left ${i === at ? 'bg-slate-100' : ''}`}>
          {h.p ? <Photo p={h.p} className="w-10 h-10 rounded-xl shrink-0" icon="w-5 h-5" /> : <span className="w-10 h-10 shrink-0 rounded-xl grid place-items-center bg-brand-100 text-brand-700">{h.v ? <MapPin className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}</span>}
          <span className="min-w-0"><span className="block text-sm font-bold text-slate-900 truncate">{h.text}</span><span className="block text-xs text-slate-500">{h.sub}</span></span></button></li>)}
        {!hits.length && <li className="p-3 text-sm text-slate-500">Nothing found</li>}</ul>}
    </div>
  );
};
export default WherePicker;
