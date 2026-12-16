import { model } from './model.js';
import { view } from './view.js';
import { validateRegistration, validateCheckout, validateReview } from './utils.js';

const $ = s => document.querySelector(s);
const formData = f => Object.fromEntries(new FormData(f));
let pendingCheckout = false;
model.subscribe(m => view.render(m));

const openCart = () => {
  $('#cart').classList.add('open');
  $('#cart-backdrop').classList.add('open');
};
const route = async () => {
  const hash = location.hash || '#home';
  document.querySelectorAll('[data-nav]').forEach(link => {
    link.classList.toggle('active', link.dataset.nav === (hash.startsWith('#product/') ? 'shop' : hash.slice(1)));
  });
  const match = hash.match(/^#product\/(\d+)$/);
  if (match) {
    const id = Number(match[1]);
    try {
      const [product, reviews] = await Promise.all([model.product(id), model.reviews(id)]);
      if (location.hash === `#product/${id}`) view.productPage(model, product, reviews);
    } catch (err) {
      if (location.hash === `#product/${id}`) view.productError(err.message);
    }
    return;
  }
  if (hash === '#profile') {
    if (!model.user) {
      view.profilePage(model);
      return;
    }
    try {
      const orders = await model.orders();
      if (location.hash === '#profile') view.profilePage(model, orders);
    } catch (err) {
      if (location.hash === '#profile') view.profileError(err.message);
    }
    return;
  }
  view.showPage(hash === '#shop' ? 'shop-page' : 'home-page');
};
window.addEventListener('hashchange', route);

document.addEventListener('click', async e => {
  const t = e.target;
  if (t.dataset.add) {
    model.add(Number(t.dataset.add));
    if (t.closest('.product-detail-layout')) openCart();
    return;
  }
  if (t.dataset.buy) {
    model.add(Number(t.dataset.buy));
    if (model.user) $('#checkout-dlg').showModal();
    else { pendingCheckout = true; $('#login-dlg').showModal(); }
    return;
  }
  if (t.dataset.scrollReviews) {
    $('#reviews').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const productCard = t.closest('[data-product-id]');
  if (productCard && !t.closest('button')) {
    location.hash = `#product/${productCard.dataset.productId}`;
    return;
  }
  if (t.id === 'login-btn' || t.id === 'open-login' || t.id === 'profile-login-btn') {
    $('#register-dlg').close();
    $('#login-dlg').showModal();
  }
  if (t.id === 'register-btn' || t.id === 'open-register' || t.id === 'profile-register-btn') {
    $('#login-dlg').close();
    $('#register-dlg').showModal();
  }
  if (t.id === 'logout-btn') { await model.logout(); await route(); }
  if (t.id === 'cart-btn') openCart();
  if (t.id === 'cart-close' || t.id === 'cart-backdrop') {
    $('#cart').classList.remove('open');
    $('#cart-backdrop').classList.remove('open');
  }
  if (t.id === 'checkout-btn') {
    if (model.user) $('#checkout-dlg').showModal();
    else { pendingCheckout = true; $('#login-dlg').showModal(); }
  }
  if (t.id === 'review-login-btn') $('#login-dlg').showModal();
  if (t.hasAttribute('data-close')) {
    if (['login-dlg', 'register-dlg'].includes(t.closest('dialog').id)) pendingCheckout = false;
    t.closest('dialog').close();
  }
  if (t.closest('[data-category]')) {
    const card = t.closest('[data-category]');
    model.setFilter('category', card.dataset.category);
    document.querySelector('.filters [data-filter="category"]').value = card.dataset.category;
    document.querySelectorAll('.category-card').forEach(el => el.classList.toggle('active', el === card));
  }
  if (t.dataset.categoryLink) {
    model.setFilter('category', t.dataset.categoryLink);
    document.querySelector('.filters [data-filter="category"]').value = t.dataset.categoryLink;
    document.querySelectorAll('.category-card').forEach(card =>
      card.classList.toggle('active', card.dataset.category === t.dataset.categoryLink));
  }
});
for (const id of ['login-dlg', 'register-dlg']) {
  $(`#${id}`).addEventListener('cancel', () => { pendingCheckout = false; });
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.filter) {
    model.setFilter(t.dataset.filter, t.value);
    if (t.dataset.filter === 'category') {
      document.querySelectorAll('.category-card').forEach(card =>
        card.classList.toggle('active', card.dataset.category === t.value));
    }
  }
  if (t.dataset.qty) model.qty(Number(t.dataset.qty), Number(t.value));
});

for (const mode of ['login', 'register']) {
  $(`#${mode}-form`).addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, data = formData(f);
    const errors = mode === 'register' ? validateRegistration(data) : {};
    view.errors(f, errors);
    if (Object.keys(errors).length) return;
    try {
      await model[mode](data);
      f.reset();
      $(`#${mode}-dlg`).close();
      if (pendingCheckout) {
        pendingCheckout = false;
        $('#checkout-dlg').showModal();
      }
      await route();
    } catch (err) {
      view.errors(f, err.fields, err.message);
    }
  });
}

$('#checkout-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, data = formData(f), errors = validateCheckout(data);
  view.errors(f, errors);
  if (Object.keys(errors).length) return;
  try {
    const order = await model.checkout(data);
    f.reset();
    $('#checkout-dlg').close();
    $('#cart').classList.remove('open');
    $('#cart-backdrop').classList.remove('open');
    await route();
    alert(`Order #${order.id} placed. Pay on delivery.`);
  } catch (err) {
    view.errors(f, err.fields, err.message);
  }
});

$('#product-page').addEventListener('submit', async e => {
  if (e.target.id !== 'product-review-form') return;
  e.preventDefault();
  const f = e.target, data = formData(f), errors = validateReview(data);
  view.errors(f, errors);
  if (Object.keys(errors).length) return;
  const match = location.hash.match(/^#product\/(\d+)$/);
  if (!match) return;
  try {
    await model.submitReview(Number(match[1]), { rating: Number(data.rating), comment: data.comment });
    await route();
  } catch (err) {
    view.errors(f, err.fields, err.message);
  }
});

model.load().then(route).catch(() => {
  if (location.hash === '#profile') view.profileError('Could not reach your profile. Run npm start and reload.');
  else if (location.hash.startsWith('#product/')) view.productError('Could not reach the product. Run npm start and reload.');
  else $('#grid').innerHTML = '<p class="empty">Could not reach the server. Run npm start and reload.</p>';
});
