import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Razorpay from 'razorpay';
import { User, Product, Settings, RateHistory, Order, Complaint, Feedback, CATEGORIES, STATUSES } from './models.js';
import { price, ratesReady } from './pricing.js';
import { seed } from './seed.js';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const { JWT_SECRET, MONGODB_URI, CLIENT_URL, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } = process.env;
if (!JWT_SECRET || !MONGODB_URI) { console.error('Set JWT_SECRET and MONGODB_URI in .env'); process.exit(1); }
const rzp = RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET }) : null;

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(cors({ origin: CLIENT_URL || true }));
app.use(express.json({ limit: '100kb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 400 }));
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: 'Too many attempts, try later' } });
app.use('/uploads', express.static(path.join(__dir, 'uploads')));

// ---------- helpers ----------
const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const S = (v, n = 500) => String(v ?? '').trim().slice(0, n);
const MOBILE = /^[6-9]\d{9}$/;
const getSettings = () => Settings.findOneAndUpdate({ key: 'main' }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });
const sign = (u) => jwt.sign({ id: u._id, role: u.role }, JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ id: u._id, name: u.name, mobile: u.mobile, email: u.email, role: u.role, addresses: u.addresses });
const withPrice = (p, s) => ({ ...p.toObject(), price: price(p, s) });

async function auth(req, res, next) {
  try {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    if (!t) return bad(res, 'Login required', 401);
    const d = jwt.verify(t, JWT_SECRET);
    const u = await User.findById(d.id);
    if (!u) return bad(res, 'Login required', 401);
    req.user = u; next();
  } catch { bad(res, 'Session expired, please login again', 401); }
}
const admin = [auth, (req, res, next) => (req.user.role === 'admin' ? next() : bad(res, 'Admin only', 403))];

// ---------- metal rates ----------
const r2 = (n) => Math.round(n * 100) / 100;
async function applyRates(gold22, silver925, source) {
  const s = await getSettings();
  Object.assign(s, { gold22, silver925, source, updatedAt: new Date(), lastError: null });
  await s.save();
  await RateHistory.create({ gold22, silver925, source });
  return s;
}
async function fetchLiveRates() {
  const key = process.env.GOLDAPI_KEY;
  if (!key) throw new Error('GOLDAPI_KEY not set');
  const get = async (sym) => { const r = await fetch(`https://www.goldapi.io/api/${sym}/INR`, { headers: { 'x-access-token': key } }); if (!r.ok) throw new Error(`${sym} HTTP ${r.status}`); return r.json(); };
  const [g, s] = await Promise.all([get('XAU'), get('XAG')]);
  if (!(g.price_gram_22k > 0 && s.price_gram_24k > 0)) throw new Error('Unexpected rate API response');
  return applyRates(r2(g.price_gram_22k), r2(s.price_gram_24k * 0.925), 'GoldAPI.io national reference rate (INR)');
}
async function refreshSafely() {
  try { return { ok: true, s: await fetchLiveRates() }; }
  catch (e) { await Settings.updateOne({ key: 'main' }, { lastError: `${new Date().toISOString()}: ${e.message}` }); return { ok: false, error: e.message }; } // keeps last good rate
}
setInterval(async () => { const s = await Settings.findOne({ key: 'main' }); if (s?.auto) refreshSafely(); }, 30 * 60 * 1000);

const ratePublic = (s) => ({ gold22: s.gold22 && s.gold22 + (s.goldAdj || 0), silver925: s.silver925 && s.silver925 + (s.silverAdj || 0), ready: ratesReady(s), updatedAt: s.updatedAt, source: s.source, makingType: s.makingType, makingValue: s.makingValue, gstPercent: s.gstPercent, stale: !!s.lastError });
app.get('/api/rates', h(async (_q, res) => res.json(ratePublic(await getSettings()))));
app.post('/api/rates/refresh', admin, h(async (_q, res) => { const r = await refreshSafely(); r.ok ? res.json(ratePublic(r.s)) : bad(res, 'Rate API failed: ' + r.error + '. Last good rate is still in use.', 502); }));
app.get('/api/admin/rates', admin, h(async (_q, res) => res.json({ settings: await getSettings(), history: await RateHistory.find().sort({ at: -1 }).limit(50) })));
app.put('/api/admin/rates', admin, h(async (req, res) => {
  const b = req.body, s = await getSettings();
  const num = (v) => (v === '' || v == null ? undefined : Number(v));
  const gold22 = num(b.gold22) ?? s.gold22, silver925 = num(b.silver925) ?? s.silver925;
  if (!(gold22 > 0 && silver925 > 0)) return bad(res, 'Enter valid gold and silver rates');
  for (const k of ['goldAdj', 'silverAdj', 'makingValue', 'gstPercent']) if (num(b[k]) !== undefined) { if (!Number.isFinite(num(b[k])) || num(b[k]) < (k.endsWith('Adj') ? -1e6 : 0)) return bad(res, 'Invalid ' + k); s[k] = num(b[k]); }
  if (['percent', 'perGram'].includes(b.makingType)) s.makingType = b.makingType;
  if (typeof b.auto === 'boolean') s.auto = b.auto;
  await s.save();
  res.json(await applyRates(gold22, silver925, 'Manual (admin)'));
}));

// ---------- auth ----------
app.post('/api/auth/register', authLimit, h(async (req, res) => {
  const name = S(req.body.name, 80), mobile = S(req.body.mobile, 10), password = String(req.body.password || '');
  if (name.length < 2 || !MOBILE.test(mobile)) return bad(res, 'Enter your name and a valid 10-digit mobile number');
  if (password.length < 8) return bad(res, 'Password must be at least 8 characters');
  if (await User.findOne({ mobile })) return bad(res, 'This mobile number is already registered', 409);
  const u = await User.create({ name, mobile, email: S(req.body.email, 120) || undefined, password: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: sign(u), user: publicUser(u) });
}));
app.post('/api/auth/login', authLimit, h(async (req, res) => {
  const name = S(req.body.name, 80).toLowerCase();
  if (!name) return bad(res, 'Please enter your name');
  const u = await User.findOne({ mobile: S(req.body.mobile, 10) }).select('+password');
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password))) return bad(res, 'Wrong mobile number or password', 401);
  if (u.name.trim().toLowerCase() !== name) return bad(res, 'Name does not match this account', 401);
  res.json({ token: sign(u), user: publicUser(u) });
}));
app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));
app.put('/api/me', auth, h(async (req, res) => {
  const u = req.user;
  if (req.body.name) u.name = S(req.body.name, 80);
  if (req.body.email !== undefined) u.email = S(req.body.email, 120);
  if (Array.isArray(req.body.addresses)) u.addresses = req.body.addresses.slice(0, 5).map((a) => ({ name: S(a.name, 80), line: S(a.line, 200), city: S(a.city, 60), state: S(a.state, 60), pincode: S(a.pincode, 6) }));
  await u.save(); res.json(publicUser(u));
}));

// ---------- products ----------
app.get('/api/products', h(async (req, res) => {
  const s = await getSettings(), q = req.query, f = { active: true };
  if (CATEGORIES.includes(q.category)) f.category = q.category;
  if (['gold', 'silver'].includes(q.metal)) f.metal = q.metal;
  if (q.q) { const rx = new RegExp(S(q.q, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); f.$or = [{ name: rx }, { category: rx }]; }
  if (q.new) f.createdAt = { $gte: new Date(Date.now() - 30 * 864e5) };
  let list = (await Product.find(f).sort({ createdAt: -1 })).map((p) => withPrice(p, s));
  const min = Number(q.min) || 0, max = Number(q.max) || Infinity;
  if (ratesReady(s)) list = list.filter((p) => p.price.total >= min && p.price.total <= max);
  if (q.sort === 'low') list.sort((a, b) => a.price?.total - b.price?.total);
  if (q.sort === 'high') list.sort((a, b) => b.price?.total - a.price?.total);
  res.json(list);
}));
app.get('/api/products/counts', h(async (_q, res) => { const c = await Product.aggregate([{ $match: { active: true } }, { $group: { _id: '$category', n: { $sum: 1 } } }]); res.json(Object.fromEntries(c.map((x) => [x._id, x.n]))); }));
app.get('/api/products/:id', h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Not found', 404);
  const p = await Product.findOne({ _id: req.params.id, active: true });
  p ? res.json(withPrice(p, await getSettings())) : bad(res, 'Not found', 404);
}));
const productBody = (b) => ({ name: S(b.name, 120), category: b.category, metal: String(b.category || '').startsWith('Gold') ? 'gold' : 'silver',
  purity: String(b.category || '').startsWith('Gold') ? '22K (916)' : '925 Sterling', weight: Number(b.weight), description: S(b.description, 1000), image: S(b.image, 300), stock: Math.max(0, Math.floor(Number(b.stock) || 0)), active: b.active !== false });
app.get('/api/admin/products', admin, h(async (_q, res) => { const s = await getSettings(); res.json((await Product.find().sort({ createdAt: -1 })).map((p) => withPrice(p, s))); }));
app.post('/api/admin/products', admin, h(async (req, res) => res.status(201).json(await Product.create(productBody(req.body)))));
app.put('/api/admin/products/:id', admin, h(async (req, res) => { const p = await Product.findByIdAndUpdate(req.params.id, productBody(req.body), { new: true, runValidators: true }); p ? res.json(p) : bad(res, 'Not found', 404); }));
app.delete('/api/admin/products/:id', admin, h(async (req, res) => { await Product.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));

const upload = multer({ storage: multer.diskStorage({ destination: path.join(__dir, 'uploads'), filename: (_r, f, cb) => cb(null, crypto.randomBytes(10).toString('hex') + ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' })[f.mimetype]) }),
  limits: { fileSize: 3 * 1024 * 1024 }, fileFilter: (_r, f, cb) => cb(['image/jpeg', 'image/png', 'image/webp'].includes(f.mimetype) ? null : new Error('Only JPG, PNG or WEBP images'), ['image/jpeg', 'image/png', 'image/webp'].includes(f.mimetype)) });
app.post('/api/admin/upload', admin, upload.single('image'), (req, res) => (req.file ? res.json({ url: '/uploads/' + req.file.filename }) : bad(res, 'No image')));

// ---------- wishlist ----------
app.get('/api/wishlist', auth, h(async (req, res) => { const s = await getSettings(); res.json((await Product.find({ _id: { $in: req.user.wishlist }, active: true })).map((p) => withPrice(p, s))); }));
app.post('/api/wishlist/:id', auth, h(async (req, res) => {
  const id = req.params.id, has = req.user.wishlist.some((x) => String(x) === id);
  req.user.wishlist = has ? req.user.wishlist.filter((x) => String(x) !== id) : [...req.user.wishlist, id];
  await req.user.save(); res.json({ ids: req.user.wishlist });
}));
app.get('/api/wishlist/ids', auth, (req, res) => res.json({ ids: req.user.wishlist }));

// ---------- orders & payments ----------
const newOrderId = () => 'BVS-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();
async function markPaid(order, paymentId) {
  const o = await Order.findOneAndUpdate({ _id: order._id, paymentStatus: { $ne: 'Paid' } }, { paymentStatus: 'Paid', status: 'Payment Confirmed', paymentId }, { new: true });
  if (o) for (const it of o.items) await Product.updateOne({ _id: it.product }, { $inc: { stock: -it.qty } });
  return o;
}
app.post('/api/orders', auth, h(async (req, res) => {
  if (!rzp) return bad(res, 'Online payment is not configured yet', 503);
  const s = await getSettings();
  if (!ratesReady(s)) return bad(res, 'Metal rates are not set, orders are paused', 503);
  const a = req.body.address || {}, address = { name: S(a.name, 80), line: S(a.line, 200), city: S(a.city, 60), state: S(a.state, 60), pincode: S(a.pincode, 6) };
  if (!address.name || !address.line || !address.city || !address.state || !/^\d{6}$/.test(address.pincode)) return bad(res, 'Enter a complete delivery address with a 6-digit pincode');
  const input = Array.isArray(req.body.items) ? req.body.items.slice(0, 20) : [];
  if (!input.length) return bad(res, 'Cart is empty');
  const items = []; let total = 0;
  for (const i of input) {
    const qty = Math.floor(Number(i.qty)); if (!mongoose.isValidObjectId(i.productId) || !(qty >= 1 && qty <= 5)) return bad(res, 'Invalid cart item');
    const p = await Product.findOne({ _id: i.productId, active: true });
    if (!p || p.stock < qty) return bad(res, `${p ? p.name : 'An item'} is out of stock`);
    const unit = price(p, s); total += unit.total * qty;
    items.push({ product: p._id, name: p.name, image: p.image, metal: p.metal, purity: p.purity, weight: p.weight, qty, unit });
  }
  const order = await Order.create({ orderId: newOrderId(), user: req.user._id, phone: req.user.mobile, address, items, total });
  const rz = await rzp.orders.create({ amount: total * 100, currency: 'INR', receipt: order.orderId });
  order.razorpayOrderId = rz.id; await order.save();
  res.status(201).json({ order, razorpay: { key: RAZORPAY_KEY_ID, orderId: rz.id, amount: rz.amount } });
}));
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
app.post('/api/payments/verify', auth, h(async (req, res) => {
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
  const order = await Order.findOne({ razorpayOrderId: S(oid, 60), user: req.user._id });
  if (!order || !pid || !sig) return bad(res, 'Invalid payment data');
  const expected = crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(`${oid}|${pid}`).digest('hex');
  if (!safeEq(expected, String(sig))) { await Order.updateOne({ _id: order._id, paymentStatus: 'Pending' }, { paymentStatus: 'Failed' }); return bad(res, 'Payment verification failed'); }
  await markPaid(order, S(pid, 60)); res.json(await Order.findById(order._id));
}));
app.post('/api/payments/webhook', h(async (req, res) => {
  if (!RAZORPAY_WEBHOOK_SECRET) return bad(res, 'Webhook not configured', 503);
  const exp = crypto.createHmac('sha256', RAZORPAY_WEBHOOK_SECRET).update(req.rawBody || '').digest('hex');
  if (!safeEq(exp, String(req.headers['x-razorpay-signature'] || ''))) return bad(res, 'Bad signature', 400);
  const pay = req.body?.payload?.payment?.entity;
  if (pay?.order_id) {
    const order = await Order.findOne({ razorpayOrderId: pay.order_id });
    if (order && req.body.event === 'payment.captured') await markPaid(order, pay.id);
    if (order && req.body.event === 'payment.failed') await Order.updateOne({ _id: order._id, paymentStatus: 'Pending' }, { paymentStatus: 'Failed' });
  }
  res.json({ ok: true });
}));
app.get('/api/orders/mine', auth, h(async (req, res) => res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }))));
app.get('/api/orders/track/:orderId', h(async (req, res) => {
  const o = await Order.findOne({ orderId: S(req.params.orderId, 40).toUpperCase(), phone: S(req.query.mobile, 10) });
  o ? res.json(o) : bad(res, 'No order found for this Order ID and mobile number', 404);
}));
app.get('/api/orders/:orderId', auth, h(async (req, res) => { const o = await Order.findOne({ orderId: S(req.params.orderId, 40), user: req.user._id }); o ? res.json(o) : bad(res, 'Not found', 404); }));
app.post('/api/orders/:orderId/cancel', auth, h(async (req, res) => {
  const o = await Order.findOne({ orderId: S(req.params.orderId, 40), user: req.user._id });
  if (!o) return bad(res, 'Not found', 404);
  if (['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].includes(o.status)) return bad(res, 'This order can no longer be cancelled');
  o.cancelRequested = true; await o.save(); res.json(o);
}));
app.get('/api/admin/orders', admin, h(async (req, res) => {
  const f = {}; if (STATUSES.includes(req.query.status)) f.status = req.query.status;
  if (req.query.q) { const q = S(req.query.q, 40); f.$or = [{ orderId: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { phone: q }]; }
  res.json(await Order.find(f).populate('user', 'name mobile').sort({ createdAt: -1 }).limit(200));
}));
app.put('/api/admin/orders/:id', admin, h(async (req, res) => {
  const b = req.body, set = {};
  if (STATUSES.includes(b.status)) set.status = b.status;
  if (['Pending', 'Paid', 'Failed', 'Refund Requested', 'Refunded'].includes(b.paymentStatus)) set.paymentStatus = b.paymentStatus;
  if (b.courier !== undefined) set.courier = S(b.courier, 80);
  if (b.awb !== undefined) set.awb = S(b.awb, 60);
  const o = await Order.findByIdAndUpdate(req.params.id, set, { new: true });
  o ? res.json(o) : bad(res, 'Not found', 404);
}));

// ---------- complaints & feedback ----------
app.post('/api/complaints', h(async (req, res) => {
  const b = req.body, c = { name: S(b.name, 80), mobile: S(b.mobile, 10), orderId: S(b.orderId, 40), subject: S(b.subject, 150), description: S(b.description, 2000) };
  if (!c.name || !MOBILE.test(c.mobile) || !c.subject || !c.description) return bad(res, 'Fill name, valid mobile, subject and description');
  res.status(201).json(await Complaint.create({ ...c, ref: 'CMP-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(1).toString('hex').toUpperCase() }));
}));
app.get('/api/complaints/status/:ref', h(async (req, res) => {
  const c = await Complaint.findOne({ ref: S(req.params.ref, 30).toUpperCase(), mobile: S(req.query.mobile, 10) });
  c ? res.json({ ref: c.ref, subject: c.subject, status: c.status, reply: c.reply }) : bad(res, 'No complaint found for this reference and mobile number', 404);
}));
app.post('/api/feedback', h(async (req, res) => {
  const f = { name: S(req.body.name, 80), rating: Math.round(Number(req.body.rating)), message: S(req.body.message, 1000) };
  if (!f.name || !(f.rating >= 1 && f.rating <= 5) || !f.message) return bad(res, 'Enter name, rating and message');
  res.status(201).json(await Feedback.create(f));
}));
app.get('/api/admin/complaints', admin, h(async (_q, res) => res.json(await Complaint.find().sort({ createdAt: -1 }).limit(200))));
app.put('/api/admin/complaints/:id', admin, h(async (req, res) => {
  const set = {}; if (['Open', 'In Progress', 'Resolved'].includes(req.body.status)) set.status = req.body.status; if (req.body.reply !== undefined) set.reply = S(req.body.reply, 2000);
  res.json(await Complaint.findByIdAndUpdate(req.params.id, set, { new: true }));
}));
app.get('/api/admin/feedback', admin, h(async (_q, res) => res.json(await Feedback.find().sort({ createdAt: -1 }).limit(200))));
app.delete('/api/admin/feedback/:id', admin, h(async (req, res) => { await Feedback.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));

// ---------- admin dashboard ----------
app.get('/api/admin/stats', admin, h(async (_q, res) => {
  const paid = { paymentStatus: 'Paid' };
  const [sales, orders, pending, completed, customers, products, lowStock, daily, best] = await Promise.all([
    Order.aggregate([{ $match: paid }, { $group: { _id: null, t: { $sum: '$total' } } }]),
    Order.countDocuments(), Order.countDocuments({ status: { $nin: ['Delivered', 'Cancelled'] } }), Order.countDocuments({ status: 'Delivered' }),
    User.countDocuments({ role: 'customer' }), Product.countDocuments(), Product.countDocuments({ active: true, stock: { $lte: 2 } }),
    Order.aggregate([{ $match: { ...paid, createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, total: { $sum: '$total' }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Order.aggregate([{ $match: paid }, { $unwind: '$items' }, { $group: { _id: '$items.name', qty: { $sum: '$items.qty' } } }, { $sort: { qty: -1 } }, { $limit: 5 }]),
  ]);
  res.json({ totalSales: sales[0]?.t || 0, orders, pending, completed, customers, products, lowStock, daily, best });
}));
app.get('/api/admin/customers', admin, h(async (_q, res) => {
  const users = await User.find({ role: 'customer' }).sort({ createdAt: -1 }).limit(300).lean();
  const counts = await Order.aggregate([{ $group: { _id: '$user', n: { $sum: 1 }, spent: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$total', 0] } } } }]);
  const m = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(users.map((u) => ({ ...u, orders: m[String(u._id)]?.n || 0, spent: m[String(u._id)]?.spent || 0 })));
}));

// ---------- errors, static client, start ----------
const dist = path.join(__dir, '../client/dist');
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get(/^\/(?!api|uploads).*/, (_q, res) => res.sendFile(path.join(dist, 'index.html'))); }
app.use('/api', (_q, res) => bad(res, 'Not found', 404));
app.use((err, _req, res, _next) => {
  if (err.name === 'ValidationError') return bad(res, Object.values(err.errors)[0].message);
  if (err.code === 11000) return bad(res, 'Already exists', 409);
  if (err.name === 'MulterError' || /Only JPG/.test(err.message)) return bad(res, err.message);
  console.error(err); bad(res, 'Something went wrong', 500);
});
mongoose.connect(MONGODB_URI).then(() => seed()).then(() => { const port = process.env.PORT || 5000; app.listen(port, () => console.log('BVS API on :' + port)); }).catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
