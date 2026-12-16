import { addToCart, setQty } from './utils.js';
// Model: owns state + talks to the API. Knows nothing about the DOM.
const api = async (url, opts = {}) => {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { fields: data.fields });
  return data;
};
export const model = {
  products: [], cart: JSON.parse(localStorage.getItem('gz-cart') || '[]'), user: null,
  filters: { q: '', category: '', platform: '', sort: 'name' }, listeners: [],
  subscribe(fn) { this.listeners.push(fn); },
  emit() { localStorage.setItem('gz-cart', JSON.stringify(this.cart)); this.listeners.forEach(fn => fn(this)); },
  async load() {
    this.products = await api('/api/products');
    this.user = (await api('/api/me')).user;
    this.emit();
  },
  product: id => api(`/api/products/${id}`),
  reviews: id => api(`/api/products/${id}/reviews`),
  submitReview: (id, body) => api(`/api/products/${id}/reviews`, { method: 'POST', body }),
  setFilter(k, v) { this.filters = { ...this.filters, [k]: v }; this.emit(); },
  add(id) { const p = this.products.find(x => x.id === id); this.cart = addToCart(this.cart, id, p.stock); this.emit(); },
  qty(id, q) { this.cart = setQty(this.cart, id, q); this.emit(); },
  async register(b) { this.user = (await api('/api/auth/register', { method: 'POST', body: b })).user; this.emit(); },
  async login(b) { this.user = (await api('/api/auth/login', { method: 'POST', body: b })).user; this.emit(); },
  async logout() { await api('/api/auth/logout', { method: 'POST' }); this.user = null; this.emit(); },
  async checkout(b) {
    const order = await api('/api/orders', { method: 'POST', body: { ...b, items: this.cart } });
    this.cart = []; this.products = await api('/api/products'); this.emit(); return order;
  },
  orders: () => api('/api/orders'),
};
