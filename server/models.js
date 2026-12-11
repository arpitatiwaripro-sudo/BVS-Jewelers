import mongoose from 'mongoose';
const { Schema, model } = mongoose;
export const CATEGORIES = ['Gold Earrings','Gold Rings','Gold Necklaces','Gold Bangles','Silver Rings','Silver Payal'];
export const STATUSES = ['Order Placed','Payment Confirmed','Processing','Shipped','Out for Delivery','Delivered','Cancelled'];
const ref = (m) => ({ type: Schema.Types.ObjectId, ref: m });

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  mobile: { type: String, required: true, unique: true, match: /^[6-9]\d{9}$/ },
  email: { type: String, trim: true, lowercase: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  addresses: [{ name: String, line: String, city: String, state: String, pincode: String }],
  wishlist: [ref('Product')],
}, { timestamps: true }));

export const Product = model('Product', new Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, enum: CATEGORIES },
  metal: { type: String, required: true, enum: ['gold', 'silver'] },
  purity: String,
  weight: { type: Number, required: true, min: 0.1 },
  description: { type: String, default: '' },
  image: String,
  stock: { type: Number, default: 0, min: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true }));

export const Settings = model('Settings', new Schema({
  key: { type: String, default: 'main', unique: true },
  gold22: Number, silver925: Number,          // base market rate per gram (null until set)
  goldAdj: { type: Number, default: 0 }, silverAdj: { type: Number, default: 0 }, // Dholpur local adjustment per gram
  makingType: { type: String, enum: ['percent', 'perGram'], default: 'percent' },
  makingValue: { type: Number, default: 10 },
  gstPercent: { type: Number, default: 3 },
  auto: { type: Boolean, default: false },
  source: String, updatedAt: Date, lastError: String,
}));
export const RateHistory = model('RateHistory', new Schema({ gold22: Number, silver925: Number, source: String, at: { type: Date, default: Date.now } }));

export const Order = model('Order', new Schema({
  orderId: { type: String, unique: true },
  user: ref('User'),
  phone: String,
  address: { name: String, line: String, city: String, state: String, pincode: String },
  items: [{ product: ref('Product'), name: String, image: String, metal: String, purity: String, weight: Number, qty: Number,
    unit: { rate: Number, metalValue: Number, making: Number, gst: Number, total: Number } }], // snapshot: never changes later
  total: Number,
  status: { type: String, enum: STATUSES, default: 'Order Placed' },
  paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refund Requested', 'Refunded'], default: 'Pending' },
  razorpayOrderId: String, paymentId: String,
  courier: String, awb: String, cancelRequested: { type: Boolean, default: false },
}, { timestamps: true }));

export const Complaint = model('Complaint', new Schema({
  ref: { type: String, unique: true }, name: String, mobile: String, orderId: String, subject: String, description: String,
  status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open' }, reply: String,
}, { timestamps: true }));

export const Feedback = model('Feedback', new Schema({
  name: String, rating: { type: Number, min: 1, max: 5 }, message: String,
}, { timestamps: true }));
