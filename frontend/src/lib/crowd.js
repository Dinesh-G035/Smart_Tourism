import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';

export const LEVEL = {
  low: { word: 'Calm', text: 'text-low', css: 'rgb(var(--low))' },
  moderate: { word: 'Filling up', text: 'text-moderate', css: 'rgb(var(--moderate))' },
  high: { word: 'Crowded', text: 'text-high', css: 'rgb(var(--high))' },
};
export const levelOf = (f) => LEVEL[f?.level];
export const pct = (f) => (f?.occupancy == null ? null : Math.round(f.occupancy * 100));
export const num = (n) => Number(n).toLocaleString('en-IN');
export const rupees = (n) => `₹${num(n)}`;
export const day = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${iso}T00:00`).toLocaleDateString('en-IN', opts);
export const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const isoToday = () => new Date().toLocaleDateString('en-CA');
// What people at the place say now. It replaces the forecast for today only, never for a later day.
export const live = (p, f) => (p.now && (!f || f.date === isoToday()) ? p.now : null);
// Calmest first; places nobody knows about go last.
export const order = (p, f) => { const n = live(p, f); return n ? { low: 0, moderate: 60, high: 90 }[n.level] : pct(f) ?? 999; };
export const clip = (s, n = 34) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const errorText = (e) => e.response?.data?.message || 'Could not reach the server. Try again.';

export function useGet(url) {
  const [state, set] = useState({ data: null, error: '', loading: true });
  const reload = useCallback(() => {
    if (!url) return Promise.resolve();
    return api.get(url).then((r) => set({ data: r.data, error: '', loading: false }))
      .catch((e) => set((s) => ({ ...s, error: errorText(e), loading: false })));
  }, [url]);
  useEffect(() => {
    let live = true;
    if (!url) return undefined;
    set((s) => ({ ...s, loading: true }));
    api.get(url).then((r) => live && set({ data: r.data, error: '', loading: false }))
      .catch((e) => live && set({ data: null, error: errorText(e), loading: false }));
    return () => { live = false; };
  }, [url]);
  return { ...state, reload };
}

export async function download(url, name) {
  const r = await api.get(url, { responseType: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(r.data);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
