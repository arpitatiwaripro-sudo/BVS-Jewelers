import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { FiShield, FiTruck, FiAward, FiHeadphones, FiHeart } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { api, img, inr, when, useForm } from './api.js';
import { useApp } from './ctx.jsx';

const CATS = ['Gold Earrings', 'Gold Rings', 'Gold Necklaces', 'Gold Bangles', 'Silver Rings', 'Silver Payal'];
const STEPS = ['Order Placed', 'Payment Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

function useLoad(fn, deps) {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  useEffect(() => { setD(null); setErr(''); fn().then(setD).catch((e) => setErr(e.message)); }, deps); // eslint-disable-line
  return [d, err, setD];
}
const Err = ({ m }) => (m ? <div className="err" role="alert">{m}</div> : null);

function useMobile() {
  const q = '(max-width: 820px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  return m;
}
function ProductSection({ title, list, to }) {
  if (!list?.length) return null;
  return (<section className="sec msec"><div className="wrap"><div className="row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2>{title}</h2><Link to={to} className="mute"><b>View all</b></Link></div>
    <div className="grid">{list.slice(0, 4).map((p) => <ProductCard key={p._id} p={p} />)}</div></div></section>);
}
function MobileSections() {
  const [fe] = useLoad(() => api('/products?sort=high'), []), [nw] = useLoad(() => api('/products?new=1'), []);
  return (<><ProductSection title="Featured" list={fe} to="/shop?sort=high" /><ProductSection title="New Arrivals" list={nw} to="/shop?new=1" /></>);
}
export function Categories() {
  const [list] = useLoad(() => api('/products?sort=high'), []), [counts] = useLoad(() => api('/products/counts'), []);
  const pick = (c) => list?.find((p) => p.category === c)?.image;
  return (<div className="wrap sec"><h2>Categories</h2><div className="grid">{CATS.map((c) => (<Link key={c} to={'/shop?category=' + c} className={'card' + (c.startsWith('Silver') ? ' s' : '')}>{pick(c) && <img src={img(pick(c))} alt={c} loading="lazy" />}<h3>{c}</h3><div className="mute" style={{ color: 'inherit' }}>{counts?.[c] ?? 0} designs</div></Link>))}</div></div>);
}

function ProductCard({ p }) {
  const { add, wish, toggleWish } = useApp();
  return (<div className={'card' + (p.metal === 'silver' ? ' s' : '')}>
    <Link to={'/product/' + p._id}><img src={img(p.image)} alt={p.name} loading="lazy" /></Link>
    <h3 style={{ fontSize: 20 }}>{p.name}</h3><div className="mute">{p.purity} · {p.weight} g</div>
    <div className="row"><b>{p.price ? inr(p.price.total) : 'Rate not set'}</b>
      <button className="ic" style={{ width: 38, height: 38 }} aria-label="Wishlist" onClick={() => toggleWish(p._id)}><FiHeart fill={wish.includes(p._id) ? '#722F37' : 'none'} /></button></div>
    <div className="row"><Link className="btn o sm" to={'/product/' + p._id}>Details</Link><button className="btn sm" disabled={!p.price || p.stock < 1} onClick={() => add(p._id)}>{p.stock < 1 ? 'Out of stock' : 'Add to Cart'}</button></div>
  </div>);
}

export function Home() {
  const { rates } = useApp(), loc = useLocation(), mobile = useMobile();
  const [counts] = useLoad(() => api('/products/counts'), []);
  const [feat] = useLoad(() => api('/products?sort=high'), []);
  useEffect(() => { if (loc.hash) document.querySelector(loc.hash)?.scrollIntoView(); }, [loc.hash, counts]);
  const pick = (c) => feat?.find((p) => p.category === c)?.image;
  return (<>
    <section className="hero"><div className="wrap"><div>
      <div className="eyebrow">TRUSTED SINCE GENERATIONS</div><h1>Timeless Gold &amp; Silver, Crafted with Trust</h1>
      <p className="mute" style={{ fontSize: 17, maxWidth: 520 }}>Heritage jewellery from the Sarafa Bazaar of Dholpur. Certified purity, transparent pricing, delivered across India.</p>
      <Link className="btn" to="/shop">Shop Now</Link></div>
      <div className="mosaic">{['Gold Necklaces', 'Gold Bangles', 'Gold Earrings', 'Silver Payal'].map((c) => pick(c) && <img key={c} src={img(pick(c))} alt={c} />)}</div></div></section>
    <RatesBar />
    <section className="sec"><div className="wrap trust">
      <div><i><FiShield /></i><h3>100% Purity Certified</h3><span className="mute">Hallmarked jewellery</span></div>
      <div><i><FiTruck /></i><h3>Secure &amp; Fast Delivery</h3><span className="mute">Across India</span></div>
      <div><i><FiAward /></i><h3>Trusted Since Generations</h3><span className="mute">A family legacy</span></div>
      <div><i><FiHeadphones /></i><h3>Support Always Available</h3><span className="mute">Call or WhatsApp</span></div></div></section>
    <section className="sec" style={{ paddingTop: 0 }}><div className="wrap"><h2 className="c" style={{ marginBottom: 24 }}>Explore Jewellery Collections</h2>
      <div className="grid catrow">{CATS.map((c) => (<div key={c} className={'card' + (c.startsWith('Silver') ? ' s' : '')}>
        {pick(c) && <img src={img(pick(c))} alt={c} />}<h3>{c}</h3><div className="mute" style={{ color: 'inherit' }}>{counts?.[c] ?? 0} designs</div>
        <Link className="btn sm" to={'/shop?category=' + c}>Explore Collection</Link></div>))}</div></div></section>
    {mobile && <MobileSections />}
    <section className="sec" style={{ background: 'var(--mocha)' }}><div className="wrap two"><ComplaintForm /><FeedbackForm /></div></section>
  </>);
}

export function RatesBar() {
  const { rates, loadRates, toast } = useApp();
  return (<div className="rates"><div className="wrap">
    <div><b>LIVE GOLD &amp; SILVER RATES</b><div className="mute" style={{ color: '#E8DCC6' }}>{rates?.ready ? <>Source: {rates.source} · Updated {when(rates.updatedAt)}{rates.stale && ' · latest refresh failed, showing last good rate'}</> : 'Rates will appear once the shop sets them'}</div></div>
    {rates?.ready && <><div>22K Gold / g<br /><b className="n">{inr(rates.gold22)}</b></div><div>925 Silver / g<br /><b className="n">{inr(rates.silver925)}</b></div></>}
    <button className="btn sm" style={{ background: '#E8DCC6', color: '#722F37' }} onClick={async () => { await loadRates(); toast('Rates refreshed'); }}>Refresh Rate</button></div></div>);
}

function ComplaintForm() {
  const [f, on, setF] = useForm({}), [err, setErr] = useState(''), [ok, setOk] = useState(''), [c, onC] = useForm({}), [st, setSt] = useState('');
  return (<div className="panel" id="complaint"><h2>Complaint</h2>
    <form onSubmit={async (e) => { e.preventDefault(); setErr(''); setOk(''); try { const r = await api('/complaints', { method: 'POST', body: f }); setOk('Complaint submitted. Your reference number is ' + r.ref); setF({}); } catch (x) { setErr(x.message); } }}>
      <label>Name<input {...on('name')} required /></label><label>Mobile number<input {...on('mobile')} inputMode="numeric" maxLength={10} required /></label>
      <label>Order ID (optional)<input {...on('orderId')} /></label><label>Subject<input {...on('subject')} required /></label>
      <label>Description<textarea rows="3" {...on('description')} required /></label><Err m={err} />{ok && <p><b>{ok}</b></p>}<button className="btn">Submit Complaint</button></form>
    <hr /><b>Check complaint status</b><form className="bar" style={{ marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); try { const r = await api(`/complaints/status/${c.ref}?mobile=${c.mobile}`); setSt(`${r.ref}: ${r.status}${r.reply ? ' · Reply: ' + r.reply : ''}`); } catch (x) { setSt(x.message); } }}>
      <input style={{ width: 150 }} placeholder="Reference" {...onC('ref')} required /><input style={{ width: 150 }} placeholder="Mobile" {...onC('mobile')} required /><button className="btn sm o">Check</button></form>{st && <p className="mute">{st}</p>}</div>);
}
function FeedbackForm() {
  const [f, on, setF] = useForm({ rating: 5 }), [err, setErr] = useState(''), [ok, setOk] = useState('');
  return (<div className="panel" id="feedback"><h2>Feedback</h2>
    <form onSubmit={async (e) => { e.preventDefault(); setErr(''); setOk(''); try { await api('/feedback', { method: 'POST', body: f }); setOk('Thank you for your feedback!'); setF({ rating: 5 }); } catch (x) { setErr(x.message); } }}>
      <label>Name<input {...on('name')} required /></label>
      <div className="stars" role="group" aria-label="Rating">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} className={i <= f.rating ? 'on' : ''} aria-label={i + ' star'} onClick={() => setF({ ...f, rating: i })}>★</button>)}</div>
      <label>Message<textarea rows="4" {...on('message')} required /></label><Err m={err} />{ok && <p><b>{ok}</b></p>}<button className="btn">Submit Feedback</button></form></div>);
}

function PriceRange({ sp, setSp }) {
  const [a, setA] = useState(sp.get('min') || ''), [b, setB] = useState(sp.get('max') || '');
  useEffect(() => { setA(sp.get('min') || ''); setB(sp.get('max') || ''); }, [sp]);
  const apply = (e) => { e.preventDefault(); const n = new URLSearchParams(sp); a ? n.set('min', a) : n.delete('min'); b ? n.set('max', b) : n.delete('max'); setSp(n); };
  return (<form className="bar" style={{ margin: 0 }} onSubmit={apply}><input type="number" min="0" style={{ width: 120 }} placeholder="Min price ₹" aria-label="Minimum price" value={a} onChange={(e) => setA(e.target.value)} />
    <input type="number" min="0" style={{ width: 120 }} placeholder="Max price ₹" aria-label="Maximum price" value={b} onChange={(e) => setB(e.target.value)} /><button className="btn o sm">Apply</button>
    {(sp.get('min') || sp.get('max')) && <button type="button" className="btn o sm" onClick={() => { setA(''); setB(''); const n = new URLSearchParams(sp); n.delete('min'); n.delete('max'); setSp(n); }}>Clear</button>}</form>);
}
export function Shop() {
  const [sp, setSp] = useSearchParams();
  const qs = sp.toString();
  const [list, err] = useLoad(() => api('/products?' + qs), [qs]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k === 'category') n.delete('metal'); setSp(n); };
  return (<div className="wrap sec"><h2>{sp.get('category') || (sp.get('metal') ? sp.get('metal')[0].toUpperCase() + sp.get('metal').slice(1) + ' Jewellery' : sp.get('new') ? 'New Arrivals' : 'Our Jewellery')}</h2>
    <div className="bar">
      <select aria-label="Metal" value={sp.get('metal') || ''} onChange={(e) => set('metal', e.target.value)}><option value="">Gold &amp; Silver</option><option value="gold">Gold</option><option value="silver">Silver</option></select>
      <select aria-label="Category" value={sp.get('category') || ''} onChange={(e) => set('category', e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      <PriceRange sp={sp} setSp={setSp} />
      <select aria-label="Sort" value={sp.get('sort') || ''} onChange={(e) => set('sort', e.target.value)}><option value="">Newest</option><option value="low">Price: Low to High</option><option value="high">Price: High to Low</option></select>
      <input aria-label="Search" placeholder="Search…" defaultValue={sp.get('q') || ''} onKeyDown={(e) => e.key === 'Enter' && set('q', e.target.value)} /></div>
    <Err m={err} />{!list && !err && <p>Loading…</p>}{list && !list.length && <p>No products found.</p>}
    <div className="grid">{list?.map((p) => <ProductCard key={p._id} p={p} />)}</div></div>);
}

export function PriceTable({ pr, qty = 1 }) {
  if (!pr) return <p className="mute">Price will show once the shop sets today's metal rates.</p>;
  return (<table className="tbl"><tbody>
    <tr><td>Metal rate / g</td><td className="r">{inr(pr.rate)}</td></tr><tr><td>Metal value</td><td className="r">{inr(pr.metalValue)}</td></tr>
    <tr><td>Making charges</td><td className="r">{inr(pr.making)}</td></tr><tr><td>GST ({pr.gstPercent}%)</td><td className="r">{inr(pr.gst)}</td></tr>
    <tr><td><b>Final price{qty > 1 ? ' × ' + qty : ''}</b></td><td className="r"><b>{inr(pr.total * qty)}</b></td></tr></tbody></table>);
}

export function ProductPage() {
  const { id } = useParams(), nav = useNavigate(), { add, wish, toggleWish } = useApp();
  const [p, err] = useLoad(() => api('/products/' + id), [id]);
  if (err) return <div className="wrap sec"><Err m={err} /></div>;
  if (!p) return <div className="wrap sec">Loading…</div>;
  return (<div className="wrap sec"><div className="pd"><div className="gal">{(p.images?.length ? p.images : [p.image]).map((u, i) => <img key={i} src={img(u)} alt={p.name} />)}</div>
    <div><h1 style={{ fontSize: 44 }}>{p.name}</h1><p className="mute">{p.category} · {p.metal === 'gold' ? 'Gold' : 'Silver'} · Purity {p.purity} · Weight {p.weight} g</p>
      <p>{p.description}</p><p><span className="pill">{p.stock > 0 ? 'In stock' : 'Out of stock'}</span></p><PriceTable pr={p.price} />
      <div className="bar" style={{ marginTop: 16 }}>
        <button className="btn o" onClick={() => toggleWish(p._id)}><FiHeart fill={wish.includes(p._id) ? '#722F37' : 'none'} /> {wish.includes(p._id) ? 'In Wishlist' : 'Add to Wishlist'}</button>
        <button className="btn" disabled={!p.price || p.stock < 1} onClick={() => add(p._id)}>Add to Cart</button>
        <button className="btn" disabled={!p.price || p.stock < 1} onClick={() => { add(p._id); nav('/checkout'); }}>Buy Now</button></div></div></div></div>);
}

function useCartItems() {
  const { cart } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => { Promise.all(cart.map((c) => api('/products/' + c.id).then((p) => ({ p, qty: c.qty })).catch(() => null))).then((r) => setItems(r.filter(Boolean))); }, [cart]);
  return items;
}
export function Cart() {
  const { setQty } = useApp(), items = useCartItems();
  if (!items) return <div className="wrap sec">Loading…</div>;
  const total = items.reduce((a, i) => a + (i.p.price?.total || 0) * i.qty, 0);
  return (<div className="wrap sec"><h2>Your Cart</h2>
    {!items.length ? <p>Your cart is empty. <Link to="/shop"><b>Continue shopping</b></Link></p> : <>
      <div className="scroll"><table className="tbl cart"><tbody>{items.map(({ p, qty }) => (<tr key={p._id}>
        <td style={{ width: 80 }}><img src={img(p.image)} alt="" width="70" /></td><td><b>{p.name}</b><div className="mute">{p.weight} g · {inr(p.price?.total || 0)} each</div></td>
        <td><button className="btn o sm" onClick={() => setQty(p._id, qty - 1)} aria-label="Less">−</button> {qty} <button className="btn o sm" onClick={() => setQty(p._id, qty + 1)} aria-label="More">+</button></td>
        <td className="r"><b>{inr((p.price?.total || 0) * qty)}</b></td></tr>))}</tbody></table></div>
      <h3 className="r" style={{ marginTop: 16 }}>Total: {inr(total)}</h3><p className="mute r">Online payment only. Prices are locked when you place your order.</p>
      <div className="r"><Link className="btn" to="/checkout">Proceed to Checkout</Link></div></>}</div>);
}

function loadRazorpay() {
  return new Promise((res, rej) => { if (window.Razorpay) return res(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load payment gateway')); document.body.appendChild(s); });
}
export function Checkout() {
  const { user, ready, cart, setCart, toast } = useApp(), nav = useNavigate(), items = useCartItems();
  const [a, on] = useForm(user?.addresses?.[0] || { name: user?.name || '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (!ready) return null;
  if (!user) return <div className="wrap sec c"><h2>Please login to checkout</h2><Link className="btn" to="/login" state={{ from: '/checkout' }}>Login / Register</Link></div>;
  if (!items) return <div className="wrap sec">Loading…</div>;
  if (!items.length) return <div className="wrap sec c"><h2>Your cart is empty</h2><Link className="btn" to="/shop">Shop Now</Link></div>;
  const total = items.reduce((x, i) => x + (i.p.price?.total || 0) * i.qty, 0);
  const pay = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const { order, razorpay } = await api('/orders', { method: 'POST', body: { address: a, items: cart.map((c) => ({ productId: c.id, qty: c.qty })) } });
      await loadRazorpay();
      new window.Razorpay({ key: razorpay.key, order_id: razorpay.orderId, amount: razorpay.amount, currency: 'INR', name: 'BVS Jewellery', description: 'Order ' + order.orderId, prefill: { name: a.name, contact: user.mobile },
        theme: { color: '#722F37' }, modal: { ondismiss: () => { setBusy(false); toast('Payment cancelled'); } },
        handler: async (r) => { try { await api('/payments/verify', { method: 'POST', body: r }); setCart([]); nav('/orders/' + order.orderId, { state: { paid: true } }); } catch { nav('/payment-failed'); } } }).open();
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (<div className="wrap sec"><h2>Checkout</h2><div className="two"><form className="panel" onSubmit={pay}><h3>Delivery address</h3>
    <label>Full name<input {...on('name')} required /></label><label>Address<textarea rows="2" {...on('line')} required /></label>
    <div className="f2"><label>City<input {...on('city')} required /></label><label>State<input {...on('state')} required /></label><label>Pincode<input {...on('pincode')} maxLength={6} inputMode="numeric" required /></label></div>
    <Err m={err} /><button className="btn" disabled={busy}>{busy ? 'Please wait…' : 'Pay ' + inr(total)}</button><p className="mute">UPI, cards, net banking and wallets via Razorpay. Cash on Delivery is not available.</p></form>
    <div className="panel"><h3>Order summary</h3>{items.map(({ p, qty }) => <div key={p._id}><b>{p.name}</b> × {qty}<PriceTable pr={p.price} qty={qty} /></div>)}<h3 className="r">Total {inr(total)}</h3></div></div></div>);
}

export function PayFail() { return <div className="wrap sec c"><h2>Payment could not be confirmed</h2><p>If money was deducted, it will be reviewed automatically. Check <Link to="/orders"><b>My Orders</b></Link> or call 9352996868.</p><Link className="btn" to="/cart">Back to Cart</Link></div>; }

function Progress({ o }) {
  if (o.status === 'Cancelled') return <p><span className="pill">Cancelled</span></p>;
  const cur = STEPS.indexOf(o.status);
  return <div>{STEPS.map((s, i) => <div key={s} className={'step' + (i > cur ? ' off' : '')}><span className="dot" />{s}</div>)}</div>;
}
export function OrderBody({ o }) {
  return (<><p><b>{o.orderId}</b> · {when(o.createdAt)}</p><p>Payment: <span className="pill">{o.paymentStatus}</span> {o.paymentId && <span className="mute">Txn {o.paymentId}</span>}{o.cancelRequested && <span className="pill"> Cancellation requested</span>}</p>
    <Progress o={o} />{o.awb && <p>Courier: {o.courier || '-'} · Tracking/AWB: <b>{o.awb}</b></p>}
    <div className="scroll"><table className="tbl"><tbody>{o.items.map((i, k) => <tr key={k}><td>{i.name} × {i.qty}<div className="mute">{i.weight} g · rate {inr(i.unit.rate)}/g · making {inr(i.unit.making)} · GST {inr(i.unit.gst)}</div></td><td className="r">{inr(i.unit.total * i.qty)}</td></tr>)}</tbody></table></div>
    <h3 className="r">Total {inr(o.total)}</h3><p className="mute">Deliver to: {o.address.name}, {o.address.line}, {o.address.city}, {o.address.state} {o.address.pincode}</p></>);
}
export function Orders() {
  const { user, ready } = useApp();
  const [list, err] = useLoad(() => (user ? api('/orders/mine') : Promise.resolve([])), [user]);
  if (ready && !user) return <div className="wrap sec c"><h2>Login to see your orders</h2><Link className="btn" to="/login">Login</Link></div>;
  return (<div className="wrap sec"><h2>My Orders</h2><Err m={err} />{list && !list.length && <p>No orders yet.</p>}
    {list?.map((o) => <Link key={o._id} to={'/orders/' + o.orderId} className="panel" style={{ display: 'block', marginBottom: 12 }}><b>{o.orderId}</b> · {inr(o.total)} · <span className="pill">{o.status}</span> <span className="pill">{o.paymentStatus}</span><div className="mute">{when(o.createdAt)}</div></Link>)}</div>);
}
export function OrderDetail() {
  const { id } = useParams(), { state } = useLocation(), { toast } = useApp();
  const [o, err, setO] = useLoad(() => api('/orders/' + id), [id]);
  return (<div className="wrap sec"><h2>Order Details</h2>{state?.paid && <p><b>Payment successful. Thank you for shopping with BVS!</b></p>}<Err m={err} />{o && <><OrderBody o={o} />
    {!o.cancelRequested && !['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].includes(o.status) && <button className="btn o" onClick={async () => { try { setO(await api(`/orders/${id}/cancel`, { method: 'POST' })); toast('Cancellation requested'); } catch (e) { toast(e.message); } }}>Request Cancellation</button>}</>}</div>);
}
export function Track() {
  const [f, on] = useForm({}), [o, setO] = useState(null), [err, setErr] = useState('');
  return (<div className="wrap sec"><h2>Track Your Order</h2><form className="panel" style={{ maxWidth: 480 }} onSubmit={async (e) => { e.preventDefault(); setErr(''); setO(null); try { setO(await api(`/orders/track/${encodeURIComponent(f.orderId)}?mobile=${f.mobile}`)); } catch (x) { setErr(x.message); } }}>
    <label>Order ID<input {...on('orderId')} required /></label><label>Mobile number used for the order<input {...on('mobile')} inputMode="numeric" maxLength={10} required /></label><Err m={err} /><button className="btn">Track</button></form>
    {o && <div className="panel" style={{ marginTop: 20 }}><OrderBody o={o} /></div>}</div>);
}
export function Wishlist() {
  const { user, ready, wish } = useApp();
  const [list, err] = useLoad(() => (user ? api('/wishlist') : Promise.resolve([])), [user, wish.length]);
  if (ready && !user) return <div className="wrap sec c"><h2>Login to see your wishlist</h2><Link className="btn" to="/login">Login</Link></div>;
  return <div className="wrap sec"><h2>Wishlist</h2><Err m={err} />{list && !list.length && <p>Your wishlist is empty.</p>}<div className="grid">{list?.map((p) => <ProductCard key={p._id} p={p} />)}</div></div>;
}

export function Auth() {
  const { login, user } = useApp(), nav = useNavigate(), { state } = useLocation();
  const [reg, setReg] = useState(false), [f, on] = useForm({}), [err, setErr] = useState('');
  useEffect(() => { if (user) nav(state?.from || '/account', { replace: true }); }, [user]); // eslint-disable-line
  return (<div className="wrap sec"><form className="panel" style={{ maxWidth: 440, margin: '0 auto' }} onSubmit={async (e) => { e.preventDefault(); setErr(''); try { login(await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: f })); } catch (x) { setErr(x.message); } }}>
    <h2>{reg ? 'Create Account' : 'Login'}</h2><label>Full name<input {...on('name')} autoComplete="name" required /></label>
    <label>Mobile number<input {...on('mobile')} inputMode="numeric" maxLength={10} required /></label>{reg && <label>Email (optional)<input type="email" {...on('email')} /></label>}
    <label>Password{reg && ' (min 8 characters)'}<input type="password" {...on('password')} required minLength={reg ? 8 : 1} /></label><Err m={err} />
    <button className="btn">{reg ? 'Register' : 'Login'}</button><p className="mute">{reg ? 'Already have an account?' : 'New customer?'} <a href="#" onClick={(e) => { e.preventDefault(); setReg(!reg); setErr(''); }}><b>{reg ? 'Login' : 'Create account'}</b></a></p></form></div>);
}
export function Account() {
  const { user, ready, logout, setUser, toast } = useApp(), nav = useNavigate();
  const [f, on] = useForm({ name: user?.name, email: user?.email, ...(user?.addresses?.[0] || {}) });
  if (ready && !user) return <div className="wrap sec c"><h2>Please login</h2><Link className="btn" to="/login">Login</Link></div>;
  if (!user) return null;
  return (<div className="wrap sec"><h2>My Profile</h2><div className="two"><form className="panel" onSubmit={async (e) => { e.preventDefault(); try { setUser(await api('/me', { method: 'PUT', body: { name: f.name, email: f.email, addresses: f.line ? [{ name: f.name, line: f.line, city: f.city, state: f.state, pincode: f.pincode }] : [] } })); toast('Profile saved'); } catch (x) { toast(x.message); } }}>
    <label>Full name<input {...on('name')} required /></label><label>Mobile number<input value={user.mobile} disabled /></label><label>Email<input {...on('email')} /></label>
    <h3>Saved address</h3><label>Address<input {...on('line')} /></label><div className="f2"><label>City<input {...on('city')} /></label><label>State<input {...on('state')} /></label><label>Pincode<input {...on('pincode')} maxLength={6} /></label></div><button className="btn">Save</button></form>
    <div className="panel"><h3>Quick links</h3><p><Link to="/orders"><b>My Orders</b></Link></p><p><Link to="/wishlist"><b>Wishlist</b></Link></p>{user.role === 'admin' && <p><Link to="/admin"><b>Admin Dashboard</b></Link></p>}<button className="btn o" onClick={() => { logout(); nav('/'); }}>Logout</button></div></div></div>);
}

export function Info() {
  const loc = useLocation();
  useEffect(() => { if (loc.hash) document.querySelector(loc.hash)?.scrollIntoView(); }, [loc.hash]);
  const Q = ({ q, a }) => <details style={{ marginBottom: 10 }}><summary><b>{q}</b></summary><p>{a}</p></details>;
  return (<div className="wrap sec"><h2>About Us</h2><p style={{ maxWidth: 720 }}>BVS – Brijmohan Vishnu Soni Jewellery Store is a traditional gold and silver jeweller in Sarafa Bazaar, Dholpur, built on purity, trust and generations of experience. We craft and sell gold and silver jewellery with transparent pricing and customer satisfaction at the centre.</p>
    <h2 id="help" style={{ marginTop: 36 }}>Help</h2>
    <Q q="How do I order?" a="Pick a piece, add it to the cart, login with your mobile number and pay online." /><Q q="Which payments are accepted?" a="UPI, debit and credit cards, net banking and wallets through Razorpay. Cash on Delivery is not available." />
    <Q q="Where do you deliver?" a="All over India. You can track your order with your Order ID and mobile number." /><Q q="Returns and cancellations" a="Request cancellation from My Orders before the order ships. Refunds are managed by the shop and shown as the payment status." />
    <Q q="How is jewellery priced?" a="Price = weight × today's metal rate (22K gold or 925 silver) + making charges + GST. The price is locked when you place the order." /><Q q="Gold and silver purity" a="Gold jewellery is 22K (916). Silver jewellery is 925 sterling silver." />
    <h2 id="contact" style={{ marginTop: 36 }}>Contact Us</h2><p>Brijmohan Vishnu Soni Jewellery Store<br />Sarafa Bazaar, Durga Market, Koti, Dholpur, Rajasthan</p>
    <div className="bar"><a className="btn" href="tel:9352996868">Call Brijmohan Soni</a><a className="btn" href="tel:7073370646">Call Saurabh Soni</a><a className="btn o" href="https://wa.me/919352996868" target="_blank" rel="noreferrer"><FaWhatsapp /> WhatsApp</a>
      <a className="btn o" href="https://www.google.com/maps/search/?api=1&query=Sarafa+Bazaar+Durga+Market+Koti+Dholpur+Rajasthan" target="_blank" rel="noreferrer">Google Maps</a><Link className="btn o" to="/#complaint">Contact / Complaint Form</Link></div></div>);
}
