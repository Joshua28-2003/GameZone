import assert from 'node:assert/strict';
import { filterProducts, sortProducts, addToCart, cartTotal, validateRegistration, validateCheckout, validateReview, formatPrice } from './public/js/utils.js';
const P = [{ id: 1, name: 'A', description: 'x', category: 'game', platform: 'PC', price: 100 }, { id: 2, name: 'B', description: 'y', category: 'part', platform: 'PC', price: 50 }];
assert.equal(filterProducts(P, { category: 'part' }).length, 1);
assert.equal(sortProducts(P, 'price-asc')[0].id, 2);
const c0 = []; const c1 = addToCart(c0, 1, 5);
assert.equal(c0.length, 0); assert.equal(c1[0].qty, 1);          // no mutation
assert.equal(addToCart(c1, 1, 1)[0].qty, 1);                      // stock cap
assert.equal(cartTotal([{ id: 1, qty: 2 }, { id: 2, qty: 1 }], P), 250);
assert.deepEqual(validateRegistration({ name: 'Ana', email: 'a@b.co', password: 'abcdefg1' }), {});
assert.ok(validateRegistration({ name: '', email: 'x', password: 'short' }).email);
assert.ok(validateCheckout({ address: 'short', phone: '123' }).phone);
assert.deepEqual(validateCheckout({ address: 'Purok 1, Brgy Dahican, Mati City', phone: '0917 123 4567' }), {});
assert.deepEqual(validateReview({ rating: '5', comment: 'Great game!' }), {});
assert.ok(validateReview({ rating: '6', comment: 'Good' }).rating);
assert.ok(validateReview({ rating: '4', comment: 'no' }).comment);
assert.ok(validateReview({ rating: '4', comment: 123 }).comment);
assert.match(formatPrice(1234.5), /1,234\.50/);
console.log('all tests passed');
