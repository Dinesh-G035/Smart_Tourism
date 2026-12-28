import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

// The ⋯ menu for actions that are not the main one.
const More = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const box = useRef();
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false), esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={box} className="relative inline-block"><button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="icon-btn"><MoreHorizontal className="w-5 h-5" /></button>
      {open && <span role="menu" className="absolute right-0 top-full z-30 w-48 p-1.5 rounded-2xl bg-raised shadow-xl rise block text-left">{items.map(([text, Icon, fn, danger]) => <button key={text} type="button" role="menuitem" onClick={() => { setOpen(false); fn(); }} className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-semibold hover:bg-slate-100 ${danger ? 'text-high' : 'text-slate-800'}`}><Icon className="w-4 h-4" />{text}</button>)}</span>}</span>
  );
};
export default More;
