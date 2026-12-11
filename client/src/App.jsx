import { useState } from 'react';
import { Routes, Route, Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiSearch, FiHeart, FiShoppingBag, FiUser, FiMenu, FiX, FiPhone, FiMapPin, FiHome, FiGrid } from 'react-icons/fi';
import { useApp } from './ctx.jsx';
import { Home, Shop, ProductPage, Cart, Checkout, Orders, OrderDetail, Track, Auth, Account, Wishlist, Info, PayFail, Categories } from './pages.jsx';
import Admin from './Admin.jsx';

function BottomNav() {
  const { cart, wish } = useApp();
  const n = cart.reduce((a, b) => a + b.qty, 0);
  const item = (to, label, Icon, badge, end) => (<NavLink to={to} end={end} className={({ isActive }) => 'bn' + (isActive ? ' on' : '')}><Icon />{label}{badge > 0 && <span className="bd">{badge}</span>}</NavLink>);
  return (<nav className="bnav" aria-label="Main">{item('/', 'Home', FiHome, 0, true)}{item('/categories', 'Categories', FiGrid)}{item('/wishlist', 'Wishlist', FiHeart, wish.length)}{item('/cart', 'Cart', FiShoppingBag, n)}{item('/account', 'Profile', FiUser)}</nav>);
}
function Layout() {
  const { user, cart, wish } = useApp(), nav = useNavigate();
  const [open, setOpen] = useState(false), [s, setS] = useState(false), [q, setQ] = useState('');
  const go = () => setOpen(false);
  return (<>
    <div className="top"><div className="wrap"><span><FiMapPin /> Sarafa Bazaar, Koti, Dholpur, Rajasthan</span>
      <span><FiPhone /> <a href="tel:9352996868" style={{ margin: 0 }}>9352996868</a><Link to="/track">Track Order</Link><Link to="/info#help">Help</Link></span></div></div>
    <header className="nav"><div className="wrap">
      <Link to="/" className="brand" onClick={go}><img src="/logo.jpg" alt="BVS logo" /><span><b>BVS</b><small className="mute">Brijmohan Vishnu Soni Jewellery Store</small></span></Link>
      <nav className={'links' + (open ? ' open' : '')} onClick={go}>
        <Link to="/">Home</Link>
        <span className="dd"><span>Collections ▾</span><span className="dm"><Link to="/shop?metal=gold">Gold</Link><Link to="/shop?metal=silver">Silver</Link></span></span>
        <Link to="/shop?new=1">New Arrivals</Link><Link to="/info">About Us</Link>
        {user?.role === 'admin' && <Link to="/admin"><b>Admin</b></Link>}
      </nav>
      <div className="icons">
        <button className="ic" aria-label="Search" onClick={() => setS(!s)}><FiSearch /></button>
        <Link className="ic hm" aria-label="Wishlist" to="/wishlist"><FiHeart />{wish.length > 0 && <span className="bd">{wish.length}</span>}</Link>
        <Link className="ic" aria-label="Cart" to="/cart"><FiShoppingBag />{cart.length > 0 && <span className="bd">{cart.reduce((a, b) => a + b.qty, 0)}</span>}</Link>
        <Link className="ic hm" aria-label={user ? 'Account' : 'Login'} to={user ? '/account' : '/login'}><FiUser /></Link>
        <button className="ic burger" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <FiX /> : <FiMenu />}</button>
      </div></div>
      {s && <div className="sbar"><form className="wrap" onSubmit={(e) => { e.preventDefault(); nav('/shop?q=' + encodeURIComponent(q)); setS(false); }}><input autoFocus placeholder="Search products or categories" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn">Search</button></form></div>}
    </header>
    <main><Outlet /></main>
    <footer><div className="wrap"><div className="g">
      <div><img src="/logo.jpg" alt="" width="56" style={{ borderRadius: '50%' }} /><h4>BVS</h4>Brijmohan Vishnu Soni Jewellery Store<br /><small>Timeless Gold &amp; Silver, Crafted with Trust</small></div>
      <div><h4>Quick Links</h4><Link to="/">Home</Link><Link to="/shop?new=1">New Arrivals</Link><Link to="/info">About Us</Link><Link to="/track">Track Order</Link></div>
      <div><h4>Gold Collection</h4>{['Earrings', 'Rings', 'Necklaces', 'Bangles'].map((c) => <Link key={c} to={'/shop?category=Gold ' + c}>{c}</Link>)}</div>
      <div><h4>Silver Collection</h4>{['Rings', 'Payal'].map((c) => <Link key={c} to={'/shop?category=Silver ' + c}>{c}</Link>)}<h4 style={{ marginTop: 10 }}>Support</h4><Link to="/#complaint">Complaint</Link><Link to="/#feedback">Feedback</Link></div>
      <div><h4>Contact Us</h4>Sarafa Bazaar, Durga Market, Koti, Dholpur, Rajasthan<br />Brijmohan Soni: <a style={{ display: 'inline' }} href="tel:9352996868">9352996868</a><br />Saurabh Soni: <a style={{ display: 'inline' }} href="tel:7073370646">7073370646</a></div>
    </div><div className="copy">© {new Date().getFullYear()} BVS – Brijmohan Vishnu Soni Jewellery Store. All rights reserved.</div></div></footer>
    <BottomNav />
  </>);
}
export default function App() {
  return (<Routes><Route element={<Layout />}>
    <Route index element={<Home />} /><Route path="shop" element={<Shop />} /><Route path="product/:id" element={<ProductPage />} />
    <Route path="categories" element={<Categories />} /><Route path="cart" element={<Cart />} /><Route path="checkout" element={<Checkout />} /><Route path="orders" element={<Orders />} /><Route path="orders/:id" element={<OrderDetail />} />
    <Route path="track" element={<Track />} /><Route path="login" element={<Auth />} /><Route path="account" element={<Account />} /><Route path="wishlist" element={<Wishlist />} />
    <Route path="info" element={<Info />} /><Route path="payment-failed" element={<PayFail />} /><Route path="admin" element={<Admin />} />
    <Route path="*" element={<div className="wrap sec c"><h2>Page not found</h2><Link className="btn" to="/">Go Home</Link></div>} />
  </Route></Routes>);
}
