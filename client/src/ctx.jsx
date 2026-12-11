import { createContext, useContext, useEffect, useState } from 'react';
import { api, tok } from './api.js';
const Ctx = createContext();
export const useApp = () => useContext(Ctx);
export function Provider({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [wish, setWish] = useState([]), [rates, setRates] = useState(null), [msg, setMsg] = useState('');
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem('bvs_cart') || '[]'); } catch { return []; } });
  const toast = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };
  const loadRates = () => api('/rates').then(setRates).catch(() => {});
  useEffect(() => {
    loadRates();
    if (!tok()) return setReady(true);
    api('/me').then((u) => { setUser(u); return api('/wishlist/ids'); }).then((w) => setWish(w.ids)).catch(() => localStorage.removeItem('bvs_token')).finally(() => setReady(true));
  }, []);
  useEffect(() => localStorage.setItem('bvs_cart', JSON.stringify(cart)), [cart]);
  const login = ({ token, user }) => { localStorage.setItem('bvs_token', token); setUser(user); api('/wishlist/ids').then((w) => setWish(w.ids)).catch(() => {}); };
  const logout = () => { localStorage.removeItem('bvs_token'); setUser(null); setWish([]); };
  const add = (id, q = 1) => { setCart((c) => (c.find((x) => x.id === id) ? c.map((x) => (x.id === id ? { ...x, qty: Math.min(5, x.qty + q) } : x)) : [...c, { id, qty: q }])); toast('Added to cart'); };
  const setQty = (id, q) => setCart((c) => (q < 1 ? c.filter((x) => x.id !== id) : c.map((x) => (x.id === id ? { ...x, qty: Math.min(5, q) } : x))));
  const toggleWish = async (id) => {
    if (!user) return toast('Please login to use your wishlist');
    try { setWish((await api('/wishlist/' + id, { method: 'POST' })).ids); } catch (e) { toast(e.message); }
  };
  return <Ctx.Provider value={{ user, setUser, ready, login, logout, cart, setCart, add, setQty, wish, toggleWish, rates, loadRates, toast }}>{children}{msg && <div className="toast" role="status">{msg}</div>}</Ctx.Provider>;
}
