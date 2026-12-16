# GameZone

A responsive gaming storefront for games, PC parts, and accessories.

Home, Shop, product details, and Profile are separate hash-based pages. Product details show stock and pricing, customer ratings, and reviews. Signed-in customers can post one rating and comment per product, add products to their cart, complete checkout, and view account details and order history from Profile.

## Run

```bash
npm install
npm start
```

Open `http://localhost:3000`.

Product review endpoints:

- `GET /api/products/:id/reviews` — public reviews and rating summary
- `POST /api/products/:id/reviews` — add a 1–5 star review (login required)