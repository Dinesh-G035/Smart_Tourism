import React, { useEffect, useState } from 'react';
import { TYPES } from '../lib/types';

// The place's photo, or a quiet tile with the icon of its type when there is none.
const Photo = ({ p, src, className = '', icon = 'w-10 h-10', eager }) => {
  const url = src || p.image;
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [url]);
  if (bad || !url || url.endsWith('/no-photo.svg')) {
    const [Icon, , tint] = TYPES[p.category] || TYPES.Nature;
    return <span aria-hidden="true" className={`grid place-items-center text-white/80 ${className}`} style={{ background: `linear-gradient(145deg, ${tint}, ${tint}b0)` }}><Icon className={icon} strokeWidth={1.4} /></span>;
  }
  return <img src={url} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => setBad(true)} className={`object-cover bg-slate-200 ${className}`} />;
};
export default Photo;
