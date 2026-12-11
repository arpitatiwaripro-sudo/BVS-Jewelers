import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Product } from './models.js';

// Starting weights only: set the real weight of each piece from Admin > Products.
const CAT = [['Gold Earrings', 'gold-earrings', 10, 4], ['Gold Rings', 'gold-rings', 10, 4], ['Gold Necklaces', 'gold-necklaces', 10, 22],
  ['Gold Bangles', 'gold-bangles', 10, 26], ['Silver Rings', 'silver-rings', 10, 7], ['Silver Payal', 'silver-payal', 8, 45]];
export async function seed() {
if (process.env.ADMIN_MOBILE && process.env.ADMIN_PASSWORD) {
  await User.updateOne({ mobile: process.env.ADMIN_MOBILE }, { $setOnInsert: { password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) }, $set: { role: 'admin', name: process.env.ADMIN_NAME || 'BVS Admin' } }, { upsert: true });
  console.log('Admin ready:', process.env.ADMIN_MOBILE);
}
if (!(await Product.countDocuments())) {
  const docs = [];
  for (const [category, slug, n, base] of CAT) for (let i = 1; i <= n; i++) docs.push({ name: `${category.replace(/s$/, '')} – Design ${i}`, category, metal: category.startsWith('Gold') ? 'gold' : 'silver',
    purity: category.startsWith('Gold') ? '22K (916)' : '925 Sterling', weight: Math.round(base * (0.8 + 0.06 * (i - 1)) * 10) / 10, stock: 5, image: `/images/${slug}/${i}.jpg`, description: `${category.replace(/s$/, '')} from BVS Jewellery, Dholpur.` });
  await Product.insertMany(docs); console.log('Seeded', docs.length, 'products');
}
}
if (process.argv[1]?.endsWith('seed.js')) { await mongoose.connect(process.env.MONGODB_URI); await seed(); await mongoose.disconnect(); }
