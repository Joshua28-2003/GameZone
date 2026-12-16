import { CATEGORIES, formatPrice, formatDate, filterProducts, sortProducts, cartTotal } from './utils.js';
// View: turns state into DOM. No fetch, no business rules.
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const view = {
  render(m) {
    const { q, category, platform, sort } = m.filters;
    const shown = sortProducts(filterProducts(m.products, { q, category, platform }), sort);
    const icons = { game: '▶', part: '⌘', accessory: '◉' };
    $('#grid').innerHTML = shown.length ? shown.map(p => {
      const stockClass = p.stock < 1 ? 'out' : p.stock < 6 ? 'low' : '';
      const stockText = p.stock < 1 ? 'Out of stock' : p.stock < 6 ? 'Low stock' : 'In stock';
      return `
      <article class="card cat-${p.category}" data-product-id="${p.id}">
        <div class="product-art">
          <span class="stock-badge ${stockClass}">${stockText}</span>
          <div class="product-icon" aria-hidden="true">${icons[p.category]}</div>
        </div>
        <div class="card-info">
          <span class="tag">${esc(CATEGORIES[p.category])} · ${esc(p.platform)}</span>
          <h3><a href="#product/${p.id}">${esc(p.name)}</a></h3>
          <p class="card-description">${esc(p.description)}</p>
          <div class="row"><strong>${formatPrice(p.price)}</strong>
            <button class="add-button" type="button" data-add="${p.id}" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Sold out' : 'Add to cart +'}</button></div>
        </div>
      </article>`;
    }).join('') : '<p class="empty">No products match. Clear a filter or try another search.</p>';
    const lines = m.cart.map(l => ({ ...l, p: m.products.find(p => p.id === l.id) })).filter(l => l.p);
    $('#cart-count').textContent = lines.reduce((n, l) => n + l.qty, 0);
    $('#cart-lines').innerHTML = lines.length ? lines.map(l => `
      <li><span>${esc(l.p.name)}</span>
        <input type="number" min="0" max="${l.p.stock}" value="${l.qty}" data-qty="${l.id}" aria-label="Quantity for ${esc(l.p.name)}">
        <b>${formatPrice(l.p.price * l.qty)}</b></li>`).join('') : '<li class="empty">Your cart is empty. Add a game or part to start.</li>';
    $('#cart-total').textContent = formatPrice(cartTotal(m.cart, m.products));
    $('#checkout-btn').disabled = !lines.length;
    $('#profile-link').hidden = !m.user;
    $('#auth-area').innerHTML = m.user
      ? `<span>Hi, ${esc(m.user.name)}</span><button id="logout-btn">Log out</button>`
      : '<button id="login-btn">Sign in</button><button id="register-btn">Create account</button>';
  },
  showPage(pageId) {
    ['home-page', 'shop-page', 'product-page', 'profile-page'].forEach(id => {
      $(`#${id}`).hidden = id !== pageId;
    });
  },
  productPage(m, product, data) {
    const icons = { game: '▶', part: '⌘', accessory: '◉' };
    const { reviews, summary, userReview } = data;
    const rating = Number(summary.average || 0);
    const reviewList = reviews.length ? reviews.map(review => `
      <article class="review-card">
        <div class="review-card-heading"><strong>${esc(review.author)}</strong><time>${esc(formatDate(review.created))}</time></div>
        <div class="review-stars" aria-label="${review.rating} out of 5 stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div>
        <p>${esc(review.comment)}</p>
      </article>`).join('') : '<p class="empty">No reviews yet. Be the first to share what you think.</p>';
    let reviewForm;
    if (!m.user) {
      reviewForm = '<div class="review-signin"><p>Sign in to share a review with the community.</p><button id="review-login-btn" type="button">Sign in to review</button></div>';
    } else if (userReview) {
      reviewForm = '<p class="review-notice">You have already reviewed this product. Thanks for sharing!</p>';
    } else {
      reviewForm = `
        <form id="product-review-form" novalidate>
          <label>Rating
            <select name="rating"><option value="">Choose a rating</option><option value="5">★★★★★ — Loved it</option><option value="4">★★★★☆ — Really good</option><option value="3">★★★☆☆ — It's okay</option><option value="2">★★☆☆☆ — Could be better</option><option value="1">★☆☆☆☆ — Disappointing</option></select>
          </label>
          <p class="err" data-err="rating"></p>
          <label>Your review
            <textarea name="comment" rows="4" maxlength="1000" placeholder="How was it? Share details that may help other players."></textarea>
          </label>
          <p class="err" data-err="comment"></p>
          <p class="err general"></p>
          <button type="submit">Post review</button>
        </form>`;
    }

    this.showPage('product-page');
    $('#product-page').innerHTML = `
      <a class="back-to-shop" href="#shop">← Back to shop</a>
      <div class="product-detail-layout">
        <div class="product-detail-art cat-${product.category}">
          <span class="product-detail-icon" aria-hidden="true">${icons[product.category]}</span>
          <span class="stock-badge ${product.stock < 1 ? 'out' : product.stock < 6 ? 'low' : ''}">${product.stock < 1 ? 'Out of stock' : product.stock < 6 ? 'Low stock' : 'In stock'}</span>
        </div>
        <div class="product-detail-info">
          <p class="tag">${esc(CATEGORIES[product.category])} · ${esc(product.platform)}</p>
          <h1>${esc(product.name)}</h1>
          <button class="detail-rating" type="button" data-scroll-reviews="true"><span class="review-stars">${'★'.repeat(Math.round(rating))}${'☆'.repeat(5 - Math.round(rating))}</span><span>${summary.count ? `${rating.toFixed(1)} (${summary.count} reviews)` : 'No reviews yet'}</span></button>
          <p class="product-detail-description">${esc(product.description || 'More details coming soon.')}</p>
          <p class="product-detail-stock">${product.stock > 0 ? `${product.stock} available` : 'Currently unavailable'}</p>
          <p class="product-detail-price">${formatPrice(product.price)}</p>
          <div class="product-purchase-actions">
            <button type="button" class="detail-add" data-add="${product.id}" ${product.stock < 1 ? 'disabled' : ''}>Add to cart</button>
            <button type="button" class="detail-buy" data-buy="${product.id}" ${product.stock < 1 ? 'disabled' : ''}>Buy now</button>
          </div>
        </div>
      </div>
      <section id="reviews" class="reviews-section">
        <div class="reviews-heading"><div><p class="section-kicker">PLAYER FEEDBACK</p><h2>Reviews &amp; comments</h2></div>
          <p class="reviews-average"><strong>${summary.count ? rating.toFixed(1) : '—'}</strong><span>${summary.count ? `${summary.count} ${summary.count === 1 ? 'review' : 'reviews'}` : 'No ratings yet'}</span></p>
        </div>
        <div class="reviews-layout">
          <div class="review-list">${reviewList}</div>
          <aside class="review-form-card"><h3>Leave a review</h3>${reviewForm}</aside>
        </div>
      </section>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  productError(message) {
    this.showPage('product-page');
    $('#product-page').innerHTML = `<a class="back-to-shop" href="#shop">← Back to shop</a><p class="empty">${esc(message)}</p>`;
  },
  profilePage(m, orders = []) {
    this.showPage('profile-page');
    if (!m.user) {
      $('#profile-page').innerHTML = `
        <div class="profile-guest">
          <p class="section-kicker">PLAYER PROFILE</p>
          <h1>Your GameZone profile</h1>
          <p>Sign in or create an account to see your profile and order history.</p>
          <div class="profile-actions"><button id="profile-login-btn" type="button">Sign in</button><button id="profile-register-btn" type="button">Create account</button></div>
        </div>`;
      return;
    }
    const role = m.user.role === 'admin' ? 'Administrator' : 'Customer';
    const orderList = orders.length ? orders.map(order => `
      <article class="profile-order">
        <div><strong>Order #${order.id}</strong><time>${esc(formatDate(order.created))}</time></div>
        <strong>${formatPrice(order.total)}</strong>
      </article>`).join('') : '<p class="empty">No orders yet. Your purchases will show up here.</p>';
    $('#profile-page').innerHTML = `
      <div class="profile-heading"><div><p class="section-kicker">PLAYER PROFILE</p><h1>Your account</h1></div><span class="profile-level">${esc(role)}</span></div>
      <section class="profile-card">
        <div class="profile-avatar" aria-hidden="true">${esc(m.user.name.trim().charAt(0).toUpperCase())}</div>
        <div class="profile-identity"><h2>${esc(m.user.name)}</h2><p>${esc(m.user.email)}</p><span>GameZone ${esc(role)}</span></div>
      </section>
      <section class="profile-orders"><div class="profile-orders-heading"><div><p class="section-kicker">YOUR PURCHASES</p><h2>Order history</h2></div><span>${orders.length} ${orders.length === 1 ? 'order' : 'orders'}</span></div>
        <div class="profile-order-list">${orderList}</div>
      </section>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  profileError(message) {
    this.showPage('profile-page');
    $('#profile-page').innerHTML = `<p class="empty">${esc(message)}</p>`;
  },
  errors(form, fields = {}, general = '') {
    form.querySelectorAll('[data-err]').forEach(el => (el.textContent = fields[el.dataset.err] || ''));
    const g = form.querySelector('.general'); if (g) g.textContent = general;
  },
};
