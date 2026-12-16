// Pure functions only: no DOM, no fetch, no globals. Shared by browser and server.
export const CATEGORIES = { game: 'Games', part: 'PC parts', accessory: 'Accessories' };
export const PLATFORMS = ['PC', 'PS5', 'Xbox', 'Switch', 'Any'];

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const formatPrice = n => peso.format(n);
export const formatDate = iso =>
  new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso.replace(' ', 'T') + 'Z'));

export const filterProducts = (list, { q = '', category = '', platform = '', maxPrice = Infinity } = {}) => {
  const term = q.trim().toLowerCase();
  return list.filter(p =>
    (!category || p.category === category) &&
    (!platform || p.platform === platform) &&
    p.price <= maxPrice &&
    (!term || `${p.name} ${p.description}`.toLowerCase().includes(term)));
};

const sorters = {
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};
export const sortProducts = (list, key) => [...list].sort(sorters[key] || (() => 0));

// cart = [{ id, qty }]; returns NEW arrays (never mutates)
export const addToCart = (cart, id, stock = Infinity) => {
  const line = cart.find(l => l.id === id);
  if (!line) return stock > 0 ? [...cart, { id, qty: 1 }] : cart;
  return cart.map(l => (l.id === id ? { ...l, qty: Math.min(l.qty + 1, stock) } : l));
};
export const setQty = (cart, id, qty) =>
  qty <= 0 ? cart.filter(l => l.id !== id) : cart.map(l => (l.id === id ? { ...l, qty } : l));
export const cartTotal = (cart, products) =>
  cart.reduce((sum, l) => sum + (products.find(p => p.id === l.id)?.price ?? 0) * l.qty, 0);

// Validators return an object of { field: message }. Empty object = valid.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validateRegistration = ({ name = '', email = '', password = '' }) => {
  const e = {};
  if (name.trim().length < 2) e.name = 'Enter your name (at least 2 characters).';
  if (!EMAIL.test(email)) e.email = 'Enter a valid email like you@example.com.';
  if (password.length < 8 || !/\d/.test(password)) e.password = 'Use 8+ characters with at least one number.';
  return e;
};
export const validateCheckout = ({ address = '', phone = '' }) => {
  const e = {};
  if (address.trim().length < 10) e.address = 'Enter a full delivery address (street, barangay, city).';
  if (!/^(\+63|0)9\d{9}$/.test(phone.replace(/[\s-]/g, ''))) e.phone = 'Use a PH mobile number like 0917 123 4567.';
  return e;
};
export const validateReview = ({ rating = '', comment = '' } = {}) => {
  const e = {};
  const score = Number(rating);
  if (!Number.isInteger(score) || score < 1 || score > 5) e.rating = 'Choose a rating from 1 to 5 stars.';
  if (typeof comment !== 'string' || comment.trim().length < 5) e.comment = 'Write at least 5 characters.';
  else if (comment.trim().length > 1000) e.comment = 'Keep your review under 1,000 characters.';
  return e;
};
