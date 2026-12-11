import { useState } from 'react';
const BASE = import.meta.env.VITE_API_URL || '';
export const tok = () => localStorage.getItem('bvs_token');
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (tok()) headers.Authorization = 'Bearer ' + tok();
  if (body) headers['Content-Type'] = 'application/json';
  const r = await fetch(BASE + '/api' + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
export const img = (u) => (u && u.startsWith('/uploads') ? BASE + u : u);
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const when = (d) => (d ? new Date(d).toLocaleString('en-IN') : '');
export function useForm(init) {
  const [v, setV] = useState(init);
  return [v, (k) => ({ value: v[k] ?? '', onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })) }), setV];
}
