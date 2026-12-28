import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Note } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorText } from '../lib/crowd';

// For the college demo only. Remove before the site goes online.
const DEMO = { tourist: ['tourist@smarttourism.com', 'tourist123'], admin: ['admin@smarttourism.com', 'admin123'] };

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('redirect');
  const put = (e) => { setError(''); setForm({ ...form, [e.target.name]: e.target.value }); };
  const demo = (k) => { setError(''); setForm({ email: DEMO[k][0], password: DEMO[k][1] }); };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await login(form.email, form.password); navigate(next?.startsWith('/') && !next.startsWith('//') ? next : r.user.role === 'admin' ? '/admin/dashboard' : '/dashboard'); } catch (x) { setError(errorText(x)); setBusy(false); }
  };
  return (
    <AuthShell title="Welcome back" photo="/places/hero-10.jpg" place="Vivekananda Rock, Kanyakumari">
      {params.get('expired') && !error && <Note>You were signed out. Sign in again.</Note>}
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="label">Email</span><input name="email" type="email" required autoComplete="email" value={form.email} onChange={put} className="field" /></label>
        <label className="block"><span className="label">Password</span><input name="password" type="password" required autoComplete="current-password" value={form.password} onChange={put} className="field" /></label>
        <Note>{error}</Note>
        <button type="submit" disabled={busy} className="btn w-full !min-h-[52px]">{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="text-sm text-slate-600">New here? <Link to={`/register${next ? `?redirect=${encodeURIComponent(next)}` : ''}`} className="inline-flex items-center min-h-[40px] font-semibold text-brand-600">Create an account</Link></p>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">Try it:<button type="button" onClick={() => demo('tourist')} className="btn-2 !text-xs !px-3">Tourist Demo</button><button type="button" onClick={() => demo('admin')} className="btn-2 !text-xs !px-3">Admin Demo</button></div>
    </AuthShell>
  );
};
export default Login;
