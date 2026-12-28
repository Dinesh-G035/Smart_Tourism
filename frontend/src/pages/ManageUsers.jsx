import React, { useState } from 'react';
import { Heart, Search } from 'lucide-react';
import { Loading, Note, Segs } from '../components/ui';
import { day, useGet } from '../lib/crowd';

const ManageUsers = () => {
  const { data, error } = useGet('/users');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [limit, setLimit] = useState(30);
  if (!data) return <div className="page"><h1 className="h1">People</h1>{error ? <Note>{error}</Note> : <Loading />}</div>;
  const w = q.trim().toLowerCase();
  const found = data.users.filter((u) => `${u.name} ${u.email} ${u.phone || ''}`.toLowerCase().includes(w));
  const shown = found.filter((u) => !role || u.role === role);
  const n = (r) => found.filter((u) => u.role === r).length;
  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="h1">People</h1><label className="relative w-full sm:w-72"><span className="sr-only">Search</span><Search className="w-4 h-4 absolute left-4 top-4 text-slate-500" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className="field !pl-11 !rounded-full" /></label></div>
      <div className="flex"><Segs label="Role" value={role} onChange={setRole} options={[['', 'All', found.length], ['tourist', 'Tourists', n('tourist')], ['admin', 'Admins', n('admin')]]} /></div>
      {shown.length ? <ul className="card !p-2 divide-y divide-slate-100">{shown.slice(0, limit).map((u) => (
        <li key={u._id} className="p-3 sm:p-4 grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_2fr_1fr_90px_110px] items-center gap-x-4 gap-y-1">
          <span className={`w-11 h-11 rounded-full grid place-items-center font-bold ${u.role === 'admin' ? 'bg-slate-900 text-surface' : 'bg-brand-100 text-brand-700'}`}>{u.name?.[0] || '?'}</span>
          <span className="min-w-0"><span className="flex items-center gap-2 font-bold text-slate-900"><span className="truncate" title={u.name}>{u.name}</span>{u.role === 'admin' && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">Admin</span>}</span><span className="block text-sm text-slate-500 truncate" title={u.email}>{u.email}</span></span>
          <span className="hidden sm:block text-sm text-slate-600 tnum truncate">{u.phone}</span>
          <span className="flex items-center justify-end gap-1.5 text-sm font-semibold text-slate-700 tnum" title={`${u.favoritesCount || 0} saved places`}><Heart className="w-4 h-4 text-high" /><span className="sr-only">Saved places</span>{u.favoritesCount || 0}</span>
          <span className="hidden sm:block text-right text-sm text-slate-500 tnum" title="Joined">{day(u.createdAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </li>))}</ul> : <p className="card text-center text-slate-600 py-12">Nobody matches</p>}
      {shown.length > limit && <button type="button" className="btn-2 mx-auto flex" onClick={() => setLimit(limit + 30)}>Show more <span className="tnum">({shown.length - limit} left)</span></button>}
    </div>
  );
};
export default ManageUsers;
