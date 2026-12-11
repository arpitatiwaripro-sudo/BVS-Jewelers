# BVS Jewellery: quick start (3 steps)

**A. Database:** make a free MongoDB Atlas cluster, add a database user, allow access from anywhere (0.0.0.0/0), copy the connection string.

**B. Run on your computer** (Node 18+):
1. `cp server/.env.example server/.env` and fill `MONGODB_URI`, `JWT_SECRET`, `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD`.
2. `npm run setup && npm run build && npm start`
3. Open http://localhost:5000 (products and the admin user are created automatically on first start).

**C. Put it online (works on your phone):** push this folder to GitHub, then on Render.com choose New > Blueprint (it reads `render.yaml`), fill the environment values, deploy.

Then login as admin, open Rates, and enter today's gold and silver rates. Details below.

---

# BVS – Brijmohan Vishnu Soni Jewellery Store

React (Vite) + CSS · Node.js + Express · MongoDB Atlas · REST API · JWT login · React Icons.

## 1. Setup (about 10 minutes)
1. Create a free MongoDB Atlas cluster, add a database user, allow your IP, and copy the connection string.
2. `cd server && cp .env.example .env` and fill in `MONGODB_URI`, `JWT_SECRET` (long random text), `ADMIN_NAME`, `ADMIN_MOBILE`, `ADMIN_PASSWORD`.
3. `npm install && npm run seed` (creates the admin user and 58 products with your photos) then `npm run dev`.
4. In a second terminal: `cd client && npm install && npm run dev`, then open http://localhost:5173.

## 2. First things to do as Admin (login with ADMIN_MOBILE / ADMIN_PASSWORD → Admin)
- **Rates tab:** enter today's 22K gold and 925 silver rates, Dholpur adjustment, making charge and GST. Until rates are set, prices show "Rate not set" and ordering is paused (no fake rates are ever shown).
- **Products tab:** the seeded weights are only starting values. Correct each product's real name, weight and stock, and upload better photos.

Login needs name + mobile number + password. The admin logs in with the ADMIN_NAME, ADMIN_MOBILE and ADMIN_PASSWORD from `.env`.

## 3. Payments (Razorpay, online only)
Create a Razorpay account, put `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (test keys first) in `server/.env`. Orders are marked paid only after the server verifies the Razorpay signature, or from the signed webhook: add `https://YOUR-API/api/payments/webhook` in the Razorpay dashboard with event `payment.captured` / `payment.failed` and put its secret in `RAZORPAY_WEBHOOK_SECRET`.

## 4. Live rates (optional)
Put a goldapi.io key in `GOLDAPI_KEY`, then use "Fetch live rates now" or turn on Automatic updates. This is a national reference rate; use the adjustment fields for your Dholpur rate. If the API fails the last good rate stays in use and the Rates tab shows the error.

## 5. Deploy
- Backend (Render, etc.): root `server`, start `npm start`, set the same env vars plus `CLIENT_URL`.
- Frontend (Vercel/Netlify): root `client`, build `npm run build`, env `VITE_API_URL=https://YOUR-API`.
- Or run `cd client && npm run build` and the Express server serves `client/dist` itself.
- Uploaded admin images are stored in `server/uploads`; on hosts with a temporary disk, move them to Cloudinary/S3 before going live.

## Main API routes
`/api/auth/register|login`, `/api/products`, `/api/rates`, `/api/orders`, `/api/payments/verify|webhook`, `/api/orders/track/:id?mobile=`, `/api/complaints`, `/api/feedback`, `/api/wishlist`, and `/api/admin/*` (admin only).
