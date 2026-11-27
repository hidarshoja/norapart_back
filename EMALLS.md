# Emalls feed

Public endpoint: `GET /api/emalls/products?page=1&item_per_page=50` on the deployed backend origin. No customer authentication is required. The payload follows the specification supplied in `agent.md`.

Use existing `FRONTEND_URL` for the storefront and `BACKEND_URL` for product image hosting. Both must be public HTTPS origins. Optional `PUBLIC_SITE_URL` overrides `FRONTEND_URL` for this feed only. No credentials, localhost, IP hosts, or signed/query-string image URLs are accepted. Absolute HTTPS CDN image URLs are preserved. Verify that configured hosts and images are publicly reachable before submitting the URL to Emalls.

```sh
curl 'https://YOUR_BACKEND_HOST/api/emalls/products'
curl 'https://YOUR_BACKEND_HOST/api/emalls/products?page=2&item_per_page=100'
```

`page` defaults to 1; `item_per_page` defaults to 50 and supports 1–500. Invalid values return 400. Pages beyond the catalog return an empty array; an empty catalog has zero pages. Products are ordered by ascending unique ID. Count and page queries share the same filters. Images are fetched in one batch for the requested page. No feed cache is used.

| Emalls field | Source |
| --- | --- |
| title / id | Product.name / string Product.id |
| price | Product.price_with_off when nonempty, otherwise Product.price |
| old_price | Product.price when current price is lower, otherwise null |
| category | Associated Category.name |
| image | First active ProductImage by ascending ID, resolved against BACKEND_URL |
| is_available | Numeric Product.amount > 0 |
| url | Storefront origin + `/shop/` + encoded Product.slug + `/` |

Prices are already Toman, as confirmed by the storefront and admin price fields. No Rial conversion is applied. Numeric strings are converted to safe integers, rounding fractional values. Cooperation prices are private and are neither selected nor returned. There is no shared price helper in this application; the mapper follows the existing storefront/Torob discount selection.

Only `Product.statuse = active`, `call_for_price = inactive`, and active associated categories are included. Active out-of-stock products remain in the feed. Call-for-price products are excluded because they have no reliable advertised selling price. Products are physically deleted by the existing delete controller; the schema has no additional draft or soft-delete fields. Missing required product data (including an active image), invalid prices, or invalid URL configuration cause a generic 500 response and a server-side error log rather than fabricated values or silently incomplete pages. Correct affected catalog records before onboarding.

There are no color, warranty, or variant models. Optional `color` and `guarantee` are omitted. `product_type` distinguishes single/group sales, not variants; both use their existing product price, stock, and detail URL.

Illustrative response only (the endpoint always reads the database):

```json
{
  "success": true,
  "products": [{
    "title": "قطعه خودرو",
    "id": "585441",
    "price": 450000,
    "old_price": 500000,
    "category": "لوازم یدکی",
    "image": "https://media.example.com/products/part.png",
    "is_available": true,
    "url": "https://shop.example.com/shop/part/"
  }],
  "total_items": 1,
  "pages_count": 1,
  "item_per_page": 50,
  "page_num": 1
}
```

Implementation: `routes/emalls.routes.js`, `controllers/emalls.controller.js`, and `services/emalls.service.js`; route registration in `app.js`; test command in `package.json`; coverage in `tests/emalls.test.js`. No schema changes or dependencies were added.

Run `npm test` in `backend`. Tests use Node's built-in test runner (no existing test framework was configured), database doubles, and a local Express HTTP server. They do not connect to MySQL or import the database bootstrap, which automatically runs schema synchronization. Live database execution, deployed URL reachability, and Emalls crawler acceptance must be checked in the deployment environment.

Validation result: all 7 tests passed with Node v22.18.0; syntax checks passed for the application and route.
