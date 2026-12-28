import React from 'react';
import { MapPin } from 'lucide-react';

// Sign in and register share one layout: a real place on one side, the form on the other.
const AuthShell = ({ title, photo, place, children }) => (
  <div className="page !max-w-6xl"><div className="grid grid-cols-1 lg:grid-cols-2 bg-surface rounded-[32px] overflow-hidden min-h-[640px]" style={{ boxShadow: 'var(--shadow)' }}>
    <div className="relative hidden lg:block"><img src={photo} alt="" className="absolute inset-0 w-full h-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" /><p className="absolute left-8 bottom-8 flex items-center gap-2 text-white font-semibold"><MapPin className="w-4 h-4" />{place}</p></div>
    <div className="p-6 sm:p-12 flex flex-col justify-center"><div className="w-full max-w-sm mx-auto space-y-6"><h1 className="h1">{title}</h1>{children}</div></div>
  </div></div>
);
export default AuthShell;
