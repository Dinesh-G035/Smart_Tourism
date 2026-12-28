import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import WhatWeStore from '../components/WhatWeStore';
import { Note } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { errorText } from '../lib/crowd';

const FIELDS = [['name', 'Name', { required: true, maxLength: 60, autoComplete: 'name' }], ['email', 'Email', { type: 'email', required: true, autoComplete: 'email' }], ['phone', 'Phone (optional)', { type: 'tel', maxLength: 20, autoComplete: 'tel' }],
  ['password', 'Password, 6 or more characters', { type: 'password', required: true, minLength: 6, autoComplete: 'new-password' }], ['confirmPassword', 'Same password again', { type: 'password', required: true, autoComplete: 'new-password' }]];

const Register = () => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '', consent: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('redirect');
  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return setError('The two passwords are different');
    setBusy(true); setError('');
    try { await register(form); navigate(next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'); } catch (x) { setError(errorText(x)); setBusy(false); }
    return undefined;
  };
  return (
    <AuthShell title="Create an account" photo="/places/hero-3.jpg" place="Shore Temple, Mahabalipuram">
      <form onSubmit={submit} className="space-y-4">
        {FIELDS.map(([k, t, p]) => <label key={k} className="block"><span className="label">{t}</span><input name={k} {...p} value={form[k]} onChange={(e) => { setError(''); setForm({ ...form, [k]: e.target.value }); }} className="field" /></label>)}
        <WhatWeStore />
        <label className="flex items-start gap-3 text-sm text-slate-700 min-h-[44px]"><input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5 w-5 h-5 shrink-0 accent-[#047857]" />I agree to my details being used this way. I can delete them any time.</label>
        <Note>{error}</Note>
        <button type="submit" disabled={busy} className="btn w-full !min-h-[52px]">{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="text-sm text-slate-600">Have an account? <Link to={`/login${next ? `?redirect=${encodeURIComponent(next)}` : ''}`} className="inline-flex items-center min-h-[40px] font-semibold text-brand-600">Sign in</Link></p>
    </AuthShell>
  );
};
export default Register;
