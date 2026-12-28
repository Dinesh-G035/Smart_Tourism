import React from 'react';

// Plain notice of what is kept, why, and who sees it (Digital Personal Data Protection Act, 2023).
const ROWS = [
  ['Name, email', 'To sign you in', 'You, admins'],
  ['Phone, emergency contact', 'Only if you add them, for SOS', 'You. Admins see your phone'],
  ['Likes, start city, saved places, trips', 'To suggest places', 'You'],
  ['Location', 'Only when you turn it on for an SOS', 'Admins, until the SOS is closed'],
  ['“How busy is it now?”', 'Your answer and the time, to help others. Your location is checked, not saved. A code for your phone is erased after a day', 'Everyone sees the answer, without your name'],
  ['Reports and ratings', 'To keep places safe and clean', 'Admins. Approved ratings show without your name'],
];
const WhatWeStore = () => (
  <details className="rounded-xl bg-slate-100 text-sm">
    <summary className="cursor-pointer min-h-[44px] px-4 flex items-center font-semibold text-slate-700">What we store and who sees it</summary>
    <dl className="px-4 pb-4 space-y-3">{ROWS.map(([a, b, c]) => <div key={a}><dt className="font-semibold text-slate-900">{a}</dt><dd className="text-slate-600">{b}</dd><dd className="text-slate-500 text-xs">Seen by: {c}</dd></div>)}</dl>
  </details>
);
export default WhatWeStore;
