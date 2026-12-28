import React from 'react';
import { LEVEL, pct } from '../lib/crowd';

// The place itself: 100 spots inside the walls, one figure = 1% of what it can hold.
const Person = ({ x, y, fill, delay, ghost }) => (
  <g className={ghost ? '' : 'pop'} style={ghost ? undefined : { animationDelay: `${delay}ms` }} fill={fill}>
    <circle cx={x} cy={y - 7} r="4.2" />
    <path d={`M${x - 6.5} ${y + 9}v-5a6.5 6.5 0 0 1 13 0v5z`} />
  </g>
);

const CrowdGround = ({ f }) => {
  const p = pct(f) ?? 0;
  const inside = Math.min(p, 100);
  const over = Math.min(Math.max(p - 100, 0), 20);
  const color = LEVEL[f?.level]?.css;
  return (
    <svg viewBox="0 0 460 210" className="w-full" role="img" aria-label={`${p} percent full. ${LEVEL[f?.level]?.word || ''}`}>
      <path d="M12 34V196H196M264 196H448V34" fill="none" stroke="rgb(var(--slate-300))" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 34L60 12H400L448 34" fill="none" stroke="rgb(var(--slate-300))" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <g key={`${f?.date}`}>
        {Array.from({ length: 100 }, (_, i) => {
          const x = 31 + (i % 20) * 21, y = 178 - Math.floor(i / 20) * 31;
          return i < inside ? <Person key={i} x={x} y={y} fill={color} delay={i * 4} /> : <Person key={i} x={x} y={y} fill="rgb(var(--slate-200))" ghost />;
        })}
        {over > 0 && <text x="230" y="209" textAnchor="middle" fontSize="12" fontWeight="700" fill={color}>+{p - 100}% waiting outside</text>}
      </g>
    </svg>
  );
};
export default CrowdGround;
