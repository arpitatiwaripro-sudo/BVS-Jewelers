import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, img, inr, when, useForm } from './api.js';
import { useApp } from './ctx.jsx';
import { CATS_LIST } from './consts.js';

const TABS = ['Rates', 'Dashboard', 'Products', 'Orders', 'Customers', 'Complaints', 'Feedback'];
const Err = ({ m }) => (m ? <div className="err" role="alert">{m}</div> : null);
function useLoad(path, dep = 0) {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  const reload = () => api(path).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { setD(null); reload(); }, [path, dep]); // eslint-disable-line
  return [d, err, reload, setD];
}

export default function Admin() {
  const { user, ready } = useApp(), [tab, setTab] = useState('Rates');
  if (!ready) return null;
  if (user?.role !== 'admin') return <div className="wrap sec c"><h2>Admin access only</h2><Link className="btn" to="/login">Login</Link></div>;
  const View = { Dashboard, Products, Rates, Orders, Customers, Complaints, Feedback }[tab];
  return (<div className="wrap sec"><h2>Admin Dashboard</h2><div className="adm">
    <div className="tabs">{TABS.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div style={{ minWidth: 0 }}><View /></div></div></div>);
}

function Dashboard() {
  const [s, err] = useLoad('/admin/stats');
  if (err) return <Err m={err} />;
  if (!s) return <p>Loading…</p>;
  const max = Math.max(1, ...s.daily.map((d) => d.total));
  const week = s.daily.slice(-7).reduce((a, d) => a + d.total, 0), today = s.daily.find((d) => d._id === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }))?.total || 0;
  return (<><div className="kpi">{[['Total Sales', inr(s.totalSales)], ['Total Orders', s.orders], ['Pending Orders', s.pending], ['Completed', s.completed], ['Customers', s.customers], ['Products', s.products], ['Low Stock', s.lowStock], ['Today', inr(today)], ['Last 7 days', inr(week)]].map(([k, v]) => <div key={k}><span className="mute">{k}</span><b>{v}</b></div>)}</div>
    <h3 style={{ marginTop: 24 }}>Daily sales (last 30 days)</h3><div className="chart">{s.daily.map((d) => <i key={d._id} title={`${d._id}: ${inr(d.total)} (${d.orders} orders)`} style={{ height: (d.total / max) * 100 + '%' }} />)}</div>
    <h3>Bestselling products</h3>{!s.best.length && <p className="mute">No paid orders yet.</p>}<ol>{s.best.map((b) => <li key={b._id}>{b._id} – {b.qty} sold</li>)}</ol></>);
}

const blank = { name: '', category: CATS_LIST[0], weight: '', stock: 1, description: '', image: '', active: true };
function Products() {
  const [n, setN] = useState(0), [list, err] = useLoad('/admin/products', n), [f, on, setF] = useForm(blank), [e, setE] = useState(''), [id, setId] = useState(null);
  const save = async (ev) => {
    ev.preventDefault(); setE('');
    try { await api(id ? '/admin/products/' + id : '/admin/products', { method: id ? 'PUT' : 'POST', body: f }); setF(blank); setId(null); setN(n + 1); } catch (x) { setE(x.message); }
  };
  const upload = async (ev) => { const fd = new FormData(); fd.append('image', ev.target.files[0]); try { const r = await api('/admin/upload', { method: 'POST', form: fd }); setF({ ...f, image: r.url }); } catch (x) { setE(x.message); } };
  return (<><form className="panel" onSubmit={save}><h3>{id ? 'Edit product' : 'Add product'}</h3><div className="f2">
    <label>Name<input {...on('name')} required /></label><label>Category<select {...on('category')}>{CATS_LIST.map((c) => <option key={c}>{c}</option>)}</select></label>
    <label>Weight (grams)<input type="number" step="0.01" min="0.1" {...on('weight')} required /></label><label>Stock<input type="number" min="0" {...on('stock')} /></label>
    <label>Image (JPG/PNG/WEBP, max 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} /></label>
    <label>Status<select value={String(f.active)} onChange={(x) => setF({ ...f, active: x.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></label></div>
    {f.image && <img src={img(f.image)} alt="" width="90" />}<label>Description<textarea rows="2" {...on('description')} /></label><Err m={e} />
    <button className="btn">{id ? 'Update' : 'Add'} product</button> {id && <button type="button" className="btn o" onClick={() => { setF(blank); setId(null); }}>Cancel</button>}</form>
    <Err m={err} /><div className="scroll"><table className="tbl" style={{ marginTop: 16 }}><thead><tr><th></th><th>Name</th><th>Wt</th><th>Stock</th><th>Price now</th><th></th></tr></thead><tbody>{list?.map((p) => (<tr key={p._id}>
      <td><img src={img(p.image)} alt="" width="46" /></td><td>{p.name}<div className="mute">{p.category}{!p.active && ' · inactive'}</div></td><td>{p.weight} g</td><td>{p.stock}{p.stock <= 2 && <span className="pill"> low</span>}</td><td>{p.price ? inr(p.price.total) : '-'}</td>
      <td><button className="btn o sm" onClick={() => { setId(p._id); setF({ ...p }); scrollTo(0, 0); }}>Edit</button> <button className="btn o sm" onClick={async () => { if (confirm('Delete ' + p.name + '?')) { await api('/admin/products/' + p._id, { method: 'DELETE' }); setN(n + 1); } }}>Delete</button></td></tr>))}</tbody></table></div></>);
}

function Rates() {
  const [n, setN] = useState(0), [d, err] = useLoad('/admin/rates', n), [f, on, setF] = useForm({}), [m, setM] = useState('');
  useEffect(() => { if (d) setF({ ...d.settings, gold22: d.settings.gold22 ?? '', silver925: d.settings.silver925 ?? '' }); }, [d]); // eslint-disable-line
  if (!d) return <Err m={err} />;
  const s = d.settings;
  return (<><form className="panel" onSubmit={async (e) => { e.preventDefault(); setM(''); try { await api('/admin/rates', { method: 'PUT', body: { ...f, auto: !!f.auto } }); setM('Saved. All prices recalculated.'); setN(n + 1); } catch (x) { setM(x.message); } }}>
    <h3>Metal rates &amp; pricing</h3><p className="mute">Source: {s.source || 'not set'} · Updated {when(s.updatedAt)}{s.lastError && <span className="err"> · Last auto-refresh failed: {s.lastError}</span>}</p>
    <div className="f2"><label>22K gold rate ₹/gram<input type="number" step="0.01" {...on('gold22')} /></label><label>925 silver rate ₹/gram<input type="number" step="0.01" {...on('silver925')} /></label>
      <label>Dholpur gold adjustment ₹/g (+/−)<input type="number" step="0.01" {...on('goldAdj')} /></label><label>Dholpur silver adjustment ₹/g (+/−)<input type="number" step="0.01" {...on('silverAdj')} /></label>
      <label>Making charge type<select {...on('makingType')}><option value="percent">Percent of metal value</option><option value="perGram">Fixed ₹ per gram</option></select></label>
      <label>Making charge value<input type="number" step="0.01" {...on('makingValue')} /></label><label>GST %<input type="number" step="0.01" {...on('gstPercent')} /></label>
      <label>Automatic updates (needs GOLDAPI_KEY)<select value={String(!!f.auto)} onChange={(x) => setF({ ...f, auto: x.target.value === 'true' })}><option value="false">Off</option><option value="true">On (every 30 min)</option></select></label></div>
    {m && <p><b>{m}</b></p>}<button className="btn">Save rates</button> <button type="button" className="btn o" onClick={async () => { setM(''); try { await api('/rates/refresh', { method: 'POST' }); setM('Fetched latest rates.'); setN(n + 1); } catch (x) { setM(x.message); } }}>Fetch live rates now</button>
    <p className="mute">The fetched rate is a national reference rate. Use the adjustment fields to match your Dholpur selling rate.</p></form>
    <h3 style={{ marginTop: 20 }}>Rate history</h3><div className="scroll"><table className="tbl"><thead><tr><th>Time</th><th>22K gold</th><th>925 silver</th><th>Source</th></tr></thead><tbody>{d.history.map((r) => <tr key={r._id}><td>{when(r.at)}</td><td>{inr(r.gold22)}</td><td>{inr(r.silver925)}</td><td>{r.source}</td></tr>)}</tbody></table></div></>);
}

function OrderRow({ o, done }) {
  const [f, on, setF] = useForm({ status: o.status, paymentStatus: o.paymentStatus, courier: o.courier || '', awb: o.awb || '' }), [open, setOpen] = useState(false), [m, setM] = useState('');
  return (<div className="panel" style={{ marginBottom: 10 }}><div style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}><b>{o.orderId}</b> · {inr(o.total)} · <span className="pill">{o.status}</span> <span className="pill">{o.paymentStatus}</span>{o.cancelRequested && <span className="pill"> Cancel requested</span>}<div className="mute">{o.user?.name} · {o.phone} · {when(o.createdAt)}</div></div>
    {open && <div style={{ marginTop: 10 }}><p className="mute">{o.items.map((i) => `${i.name} ×${i.qty} (${inr(i.unit.total)})`).join(', ')}<br />Ship to: {o.address.name}, {o.address.line}, {o.address.city}, {o.address.state} {o.address.pincode}<br />Razorpay order: {o.razorpayOrderId} · Payment: {o.paymentId || '-'}</p>
      <div className="f2"><label>Order status<select {...on('status')}>{['Order Placed', 'Payment Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Payment / refund status<select {...on('paymentStatus')}>{['Pending', 'Paid', 'Failed', 'Refund Requested', 'Refunded'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Courier<input {...on('courier')} /></label><label>Tracking / AWB<input {...on('awb')} /></label></div>
      {m && <span className="mute">{m} </span>}<button className="btn sm" onClick={async () => { try { await api('/admin/orders/' + o._id, { method: 'PUT', body: f }); setM('Saved'); done(); } catch (x) { setM(x.message); } }}>Save</button></div>}</div>);
}
function Orders() {
  const [st, setSt] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(0);
  const [list, err] = useLoad(`/admin/orders?status=${encodeURIComponent(st)}&q=${encodeURIComponent(q)}`, n);
  return (<><div className="bar"><select value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option>{['Order Placed', 'Payment Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
    <input placeholder="Search Order ID or mobile" value={q} onChange={(e) => setQ(e.target.value)} /></div><Err m={err} />{list && !list.length && <p>No orders.</p>}{list?.map((o) => <OrderRow key={o._id + o.status + o.paymentStatus} o={o} done={() => setN(n + 1)} />)}</>);
}
function Customers() {
  const [list, err] = useLoad('/admin/customers');
  return (<><Err m={err} /><div className="scroll"><table className="tbl"><thead><tr><th>Name</th><th>Mobile</th><th>Email</th><th>Joined</th><th>Orders</th><th>Paid total</th></tr></thead><tbody>{list?.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.mobile}</td><td>{u.email}</td><td>{when(u.createdAt)}</td><td>{u.orders}</td><td>{inr(u.spent)}</td></tr>)}</tbody></table></div></>);
}
function Complaints() {
  const [n, setN] = useState(0), [list, err] = useLoad('/admin/complaints', n);
  return (<><Err m={err} />{list && !list.length && <p>No complaints.</p>}{list?.map((c) => <CRow key={c._id + c.updatedAt} c={c} done={() => setN(n + 1)} />)}</>);
}
function CRow({ c, done }) {
  const [reply, setReply] = useState(c.reply || ''), [status, setStatus] = useState(c.status);
  return (<div className="panel" style={{ marginBottom: 10 }}><b>{c.ref}</b> · {c.subject} · <span className="pill">{c.status}</span><div className="mute">{c.name} · {c.mobile} {c.orderId && '· Order ' + c.orderId} · {when(c.createdAt)}</div><p>{c.description}</p>
    <label>Reply<textarea rows="2" value={reply} onChange={(e) => setReply(e.target.value)} /></label><div className="bar"><select value={status} onChange={(e) => setStatus(e.target.value)}>{['Open', 'In Progress', 'Resolved'].map((s) => <option key={s}>{s}</option>)}</select>
      <button className="btn sm" onClick={async () => { await api('/admin/complaints/' + c._id, { method: 'PUT', body: { reply, status } }); done(); }}>Save</button></div></div>);
}
function Feedback() {
  const [n, setN] = useState(0), [list, err] = useLoad('/admin/feedback', n);
  return (<><Err m={err} />{list && !list.length && <p>No feedback yet.</p>}{list?.map((f) => <div key={f._id} className="panel" style={{ marginBottom: 10 }}><b>{f.name}</b> <span style={{ color: '#B8923A' }}>{'★'.repeat(f.rating)}</span> <span className="mute">{when(f.createdAt)}</span><p>{f.message}</p>
    <button className="btn o sm" onClick={async () => { await api('/admin/feedback/' + f._id, { method: 'DELETE' }); setN(n + 1); }}>Delete</button></div>)}</>);
}
