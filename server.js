import express from 'express';
import crypto from 'node:crypto';
import { db, tx } from './db.js';
import { validateRegistration, validateCheckout, validateReview } from './public/js/utils.js';

export const app = express();
app.use(express.json());
app.use(express.static('public'));

// ---- auth helpers: scrypt password hashing + in-memory sessions in an HttpOnly cookie
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
const checkPw = (pw, stored) => { const [salt, h] = stored.split(':'); return crypto.timingSafeEqual(Buffer.from(h, 'hex'), crypto.scryptSync(pw, salt, 64)); };
const sessions = new Map();
const cookie = req => Object.fromEntries((req.headers.cookie || '').split('; ').filter(Boolean).map(c => c.split('=')));
const publicUser = u => u && { id: u.id, name: u.name, email: u.email, role: u.role };
const startSession = (res, user) => { const sid = crypto.randomUUID(); sessions.set(sid, user.id);
  res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/`); };
app.use((req, _res, next) => { const id = sessions.get(cookie(req).sid);
  req.user = id ? db.prepare('SELECT * FROM users WHERE id=?').get(id) : null; next(); });
const requireLogin = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Log in to continue.' }));
const requireAdmin = (req, res, next) => (req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only.' }));

// ---- auth routes
app.post('/api/auth/register', (req, res) => {
  const fields = validateRegistration(req.body);   // same rules as the browser
  if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields.', fields });
  const { name, email, password } = req.body;
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email.toLowerCase()))
    return res.status(409).json({ error: 'That email is already registered. Log in instead.' });
  const id = db.prepare('INSERT INTO users(name,email,hash) VALUES(?,?,?)').run(name.trim(), email.toLowerCase(), hashPw(password)).lastInsertRowid;
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(id); startSession(res, user);
  res.status(201).json({ user: publicUser(user) });
});
app.post('/api/auth/login', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(req.body.email || '').toLowerCase());
  if (!user || !checkPw(String(req.body.password || ''), user.hash)) return res.status(401).json({ error: 'Wrong email or password.' });
  startSession(res, user); res.json({ user: publicUser(user) });
});
app.post('/api/auth/logout', (req, res) => { sessions.delete(cookie(req).sid); res.setHeader('Set-Cookie', 'sid=; Max-Age=0; Path=/'); res.json({ ok: true }); });
app.get('/api/me', (req, res) => res.json({ user: publicUser(req.user) }));

// ---- products: full CRUD (write routes are admin-only)
app.get('/api/products', (req, res) => {
  const { category, q } = req.query;
  res.json(db.prepare(`SELECT * FROM products WHERE (? IS NULL OR category=?) AND (? IS NULL OR name LIKE ?) ORDER BY name`)
    .all(category || null, category || null, q || null, `%${q || ''}%`));
});
app.get('/api/products/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id);
  p ? res.json(p) : res.status(404).json({ error: 'Product not found.' });
});
app.get('/api/products/:id/reviews', (req, res) => {
  const productId = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id=?').get(productId))
    return res.status(404).json({ error: 'Product not found.' });
  const summary = db.prepare('SELECT COUNT(*) AS count, AVG(rating) AS average FROM reviews WHERE product_id=?').get(productId);
  const reviews = db.prepare(`SELECT r.id, r.rating, r.comment, r.created, u.name AS author
    FROM reviews r JOIN users u ON u.id=r.user_id
    WHERE r.product_id=? ORDER BY r.created DESC, r.id DESC LIMIT 100`).all(productId);
  const userReview = req.user
    ? db.prepare('SELECT id, rating, comment, created FROM reviews WHERE product_id=? AND user_id=?').get(productId, req.user.id) || null
    : null;
  res.json({ reviews, summary: { count: summary.count, average: summary.average || 0 }, userReview });
});
app.post('/api/products/:id/reviews', requireLogin, (req, res) => {
  const productId = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id=?').get(productId))
    return res.status(404).json({ error: 'Product not found.' });
  const fields = validateReview(req.body || {});
  if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields.', fields });
  const result = db.prepare(`INSERT INTO reviews(product_id,user_id,rating,comment)
    VALUES(?,?,?,?) ON CONFLICT(product_id,user_id) DO NOTHING`)
    .run(productId, req.user.id, Number(req.body.rating), req.body.comment.trim());
  if (!result.changes) return res.status(409).json({ error: 'You have already reviewed this product.' });
  const review = db.prepare(`SELECT r.id, r.rating, r.comment, r.created, u.name AS author
    FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.id=?`).get(result.lastInsertRowid);
  res.status(201).json(review);
});
const productBody = b => ['name', 'category', 'platform', 'price', 'stock', 'description'].map(k => b[k]);
const validProduct = b => b.name && ['game', 'part', 'accessory'].includes(b.category) && b.platform && b.price >= 0 && Number.isInteger(b.stock) && b.stock >= 0;
app.post('/api/products', requireAdmin, (req, res) => {
  if (!validProduct(req.body)) return res.status(400).json({ error: 'Invalid product data.' });
  const id = db.prepare('INSERT INTO products(name,category,platform,price,stock,description) VALUES(?,?,?,?,?,?)').run(...productBody(req.body)).lastInsertRowid;
  res.status(201).json(db.prepare('SELECT * FROM products WHERE id=?').get(id));
});
app.put('/api/products/:id', requireAdmin, (req, res) => {
  if (!validProduct(req.body)) return res.status(400).json({ error: 'Invalid product data.' });
  const r = db.prepare('UPDATE products SET name=?,category=?,platform=?,price=?,stock=?,description=? WHERE id=?').run(...productBody(req.body), req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Product not found.' });
});
app.delete('/api/products/:id', requireAdmin, (req, res) => {
  try { db.prepare('DELETE FROM products WHERE id=?').run(req.params.id).changes ? res.status(204).end() : res.status(404).json({ error: 'Product not found.' }); }
  catch { res.status(409).json({ error: 'Product has past orders or reviews; set stock to 0 instead.' }); }
});

// ---- orders (login required). Price and stock are re-checked on the server; never trust the client.
app.post('/api/orders', requireLogin, (req, res) => {
  const fields = validateCheckout(req.body);
  if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields.', fields });
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: 'Your cart is empty.' });
  try {
    const order = tx(() => {
      let total = 0; const rows = [];
      for (const { id, qty } of items) {
        const p = db.prepare('SELECT * FROM products WHERE id=?').get(id);
        if (!p || !Number.isInteger(qty) || qty < 1) throw new Error('Invalid item in cart.');
        if (p.stock < qty) throw new Error(`Only ${p.stock} left of ${p.name}.`);
        total += p.price * qty; rows.push([p, qty]);
      }
      const oid = db.prepare('INSERT INTO orders(user_id,total,address,phone) VALUES(?,?,?,?)').run(req.user.id, total, req.body.address.trim(), req.body.phone).lastInsertRowid;
      for (const [p, qty] of rows) {
        db.prepare('INSERT INTO order_items VALUES(?,?,?,?)').run(oid, p.id, qty, p.price);
        db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(qty, p.id);
      }
      return { id: Number(oid), total };
    });
    res.status(201).json(order);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.get('/api/orders', requireLogin, (req, res) =>
  res.json(db.prepare('SELECT id,total,created FROM orders WHERE user_id=? ORDER BY id DESC').all(req.user.id)));

if (process.argv[1].endsWith('server.js')) {
  // create a demo admin on first run: admin@gamezone.test / admin1234
  if (!db.prepare("SELECT 1 FROM users WHERE role='admin'").get())
    db.prepare("INSERT INTO users(name,email,hash,role) VALUES('Admin','admin@gamezone.test',?, 'admin')").run(hashPw('admin1234'));
  app.listen(process.env.PORT || 3000, () => console.log('GameZone on http://localhost:' + (process.env.PORT || 3000)));
}
