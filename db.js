import { DatabaseSync } from 'node:sqlite';   // built into Node 22.13+, no native build needed
export const db = new DatabaseSync(process.env.DB_FILE || 'gamezone.db');
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
export const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, platform TEXT NOT NULL, price REAL NOT NULL CHECK(price>=0), stock INTEGER NOT NULL CHECK(stock>=0), description TEXT);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), total REAL NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items(order_id INTEGER REFERENCES orders(id), product_id INTEGER REFERENCES products(id), qty INTEGER NOT NULL, price REAL NOT NULL);
CREATE TABLE IF NOT EXISTS reviews(
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(product_id, user_id)
);`);
if (!db.prepare('SELECT COUNT(*) n FROM products').get().n) {
  const ins = db.prepare('INSERT INTO products(name,category,platform,price,stock,description) VALUES(?,?,?,?,?,?)');
  [['Elden Ring','game','PC',2299,20,'Open-world action RPG.'],
   ['God of War Ragnarök','game','PS5',2799,12,'Kratos and Atreus face the end of the world.'],
   ['Forza Horizon 5','game','Xbox',2499,15,'Open-world racing in Mexico.'],
   ['The Legend of Zelda: Tears of the Kingdom','game','Switch',3199,10,'Explore Hyrule above and below.'],
   ['Ryzen 5 7600 Processor','part','PC',9990,8,'6 cores, AM5 socket.'],
   ['GeForce RTX 4060 8GB','part','PC',17990,5,'1080p/1440p gaming GPU.'],
   ['Corsair 16GB DDR5 RAM Kit','part','PC',3290,25,'2x8GB, 5600MHz.'],
   ['Samsung 980 1TB NVMe SSD','part','PC',4490,18,'Fast storage for load times.'],
   ['DualSense Wireless Controller','accessory','PS5',3990,14,'Haptic feedback, adaptive triggers.'],
   ['Xbox Wireless Controller','accessory','Xbox',3290,16,'Works on Xbox and PC.'],
   ['Mechanical Gaming Keyboard','accessory','PC',2490,22,'Hot-swappable red switches.'],
   ['7.1 Surround Gaming Headset','accessory','Any',1990,0,'Detachable mic, USB.']].forEach(r => ins.run(...r));
}
