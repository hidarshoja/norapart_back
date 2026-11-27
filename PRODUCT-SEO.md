# Product SEO management

## Implementation and schema

The existing Express/MySQL/Sequelize backend and Vite/React application remain in use. No dependencies or framework migrations were introduced.

| Files | Responsibility |
| --- | --- |
| `models/Product.js`, `models/ProductImage.js`, `models/ProductSlug.js`, `models/index.js` | SEO JSON, image alt text, unique slugs and historical slug reservations |
| `scripts/add-product-seo.js` | Repeatable additive schema upgrade and slug-history backfill |
| `services/product-write.js`, `validation/seo.validation.js`, `validation/product.validation.js` | Partial SEO updates, validation, slug normalization and reservation |
| `controllers/product.controller.js`, `routes/product.routes.js` | Admin writes, public/admin reads, SEO response and API slug redirects |
| `services/product-seo.js` | Shared server metadata, JSON-LD, initial product HTML, escaping |
| `routes/storefront.routes.js`, `app.js` | Initial HTML product routes, 301/404 responses, sitemaps and robots |
| `scripts/verify-product-seo.js` | Read-only HTTP smoke check against the configured database |
| `../nora/src/components/Admin/ProductSeoFields.jsx` | Localized SEO accordion, image alt fields, live preview and checklist |
| `../nora/src/components/Admin/AddProduct.jsx`, `../nora/src/pages/Admin/EditProduct.jsx`, `../nora/src/components/Admin/ProductTable.jsx` | Form integration and authenticated admin reads |
| `../nora/src/utils/product-seo-form.js`, `../nora/src/utils/product-seo.js` | Typed JSON form payload and development metadata fallback |
| `../nora/src/pages/ProductDetails.jsx`, `../nora/index.html` | Client metadata, visible description, headings, category breadcrumbs, image alt/loading, Persian document language |
| `tests/seo.test.js`, `tests/seo-api.test.js`, `../nora/tests/product-seo.test.js` | Metadata, HTTP, security, persistence-boundary and form tests |

`products.seo` is nullable JSON with `metaTitle`, `metaDescription`, `focusKeyword`, `secondaryKeywords`, `ogTitle`, `ogDescription`, `ogImage`, `canonicalUrl`, `index`, and `follow`. Existing `seo_title` and `seo_description` remain supported and synchronized for backward compatibility. `product_images.alt_text` is nullable VARCHAR(500). `products.slug` has a unique index. `product_slugs` reserves both current and previous slugs using `slug` as the primary key and `product_id` as the target. Deleted products retain reservations, preventing old links from being assigned to unrelated products.

The migration checks duplicate slugs before changing the schema and fails without renaming URLs if conflicts exist. MySQL DDL is not transactional; the migration is designed to be rerun after resolving an error. It adds columns/indexes and backfills reservations without deleting catalog records. The previous unawaited `sync({ alter: true })` call during database import was removed; schema upgrades are explicit.

## Admin UI and API

Both product forms have a Persian SEO accordion. It includes character counters, editable slug, focus keyword, removable secondary keyword tags, alt text for existing/new images, nested social and advanced accordions, desktop/mobile search previews, and a checklist. Suggested lengths (50–60/120–160) are advisory; storage limits are 120/320. The checklist is explicitly an internal heuristic, not a Google ranking score. There is no meta-keywords tag.

New images reuse the existing product uploader. Social images can use the primary image automatically, an existing product image selected after upload, or an absolute HTTPS URL. Image alt text defaults to the product name and image number. The interface follows the current light, responsive admin design; the application has no established dark-mode theme to extend.

Admin-only endpoints retain existing bearer-token authorization:

- `POST /api/product` creates products with optional `seo`, `slug`, `image_alts`.
- `PATCH /api/product/:slug` merges provided SEO keys, preserving omitted manual values. Empty values intentionally restore fallbacks. `existing_image_alts` updates are restricted to images belonging to that product. The response includes the resulting `slug`.
- `GET /api/product/admin/show/:slug` returns admin-editable products, including unpublished products and saved SEO.
- `GET /api/product/admin` supplies the admin table.

Example additional request fields (send alongside existing required product fields):

```json
{
  "slug": "لنت-ترمز",
  "seo": {
    "metaTitle": "لنت ترمز | نوراپارت",
    "metaDescription": "توضیح دقیق و واقعی محصول",
    "focusKeyword": "لنت ترمز",
    "secondaryKeywords": ["قطعات خودرو"],
    "ogTitle": "",
    "ogDescription": "",
    "ogImage": "",
    "canonicalUrl": "",
    "index": true,
    "follow": true
  },
  "image_alts": ["نمای اصلی لنت ترمز"],
  "existing_image_alts": [{"id": 12, "alt_text": "نمای جانبی لنت ترمز"}]
}
```

For creation, omit `existing_image_alts`. Image alt arrays follow upload order. SEO URL inputs require public HTTPS URLs without credentials or fragments. Metadata is normalized and escaped rather than interpreted as HTML. Unknown SEO keys are not copied into the stored JSON. Invalid input returns 400; conflicting reserved slugs return 409.

Public `GET /api/product/show/:slug` returns the existing product/reviews envelope plus `pageSeo`. It excludes cooperation prices and unpublished products/categories; only published comments are included. Historical API slugs redirect to the current API URL. Public catalog queries filter inactive products; the separate admin endpoints preserve administrative access. Public product responses and rendered HTML use `Cache-Control: no-store`.

## Metadata, fallbacks and structured data

Blank metadata falls back to product name + store name, a clean description excerpt, the configured storefront product URL, and the first active image ordered by image ID. `index` and `follow` default to true for public products. Custom canonical URLs and social overrides are respected. Client navigation uses the same `pageSeo` returned by the backend. Server-inserted metadata uses React Helmet's ownership attributes to allow replacement/removal without duplicate tags.

The Product schema uses real product IDs as SKU, `material` as the product brand (the current admin labels identify `brand` as the vehicle group), real categories and images, and only published valid 1–5 ratings. Review entries require actual review text and an identifiable author. No GTIN, MPN, condition, expiration dates, or variants are invented: these fields/models do not exist. Single/group sale type is not a variant system. Availability follows stock; there are no preorder states in this schema.

Toman selling prices are multiplied by 10 only for the IRR-denominated structured-data Offer. Call-for-price or invalid/unpriced products have no Offer. **Emalls pricing remains unchanged in Toman.** Categories are flat, so breadcrumbs are Home → Category → Product and match the visible product breadcrumb. Real category URLs use the existing `/shop?category=ID` filter.

Illustrative initial metadata and JSON-LD (values come from the database at runtime):

```html
<title>لنت ترمز | نوراپارت</title>
<meta name="description" content="توضیح دقیق و واقعی محصول">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/">
<meta property="og:type" content="product">
<meta property="og:title" content="لنت ترمز | نوراپارت">
<meta property="og:description" content="توضیح دقیق و واقعی محصول">
<meta property="og:url" content="https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/">
<meta property="og:image" content="https://YOUR_MEDIA_DOMAIN/products/pad.png">
<meta name="twitter:card" content="summary_large_image">
```

```json
[
  {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": "https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/#product",
    "name": "لنت ترمز",
    "description": "توضیح دقیق و واقعی محصول",
    "url": "https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/",
    "sku": "123",
    "image": ["https://YOUR_MEDIA_DOMAIN/products/pad.png"],
    "offers": {
      "@type": "Offer",
      "url": "https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/",
      "price": 4500000,
      "priceCurrency": "IRR",
      "availability": "https://schema.org/InStock",
      "seller": {"@type": "Organization", "name": "نوراپارت"}
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {"@type": "ListItem", "position": 1, "name": "خانه", "item": "https://YOUR_PUBLIC_DOMAIN/"},
      {"@type": "ListItem", "position": 2, "name": "قطعات", "item": "https://YOUR_PUBLIC_DOMAIN/shop?category=2"},
      {"@type": "ListItem", "position": 3, "name": "لنت ترمز", "item": "https://YOUR_PUBLIC_DOMAIN/shop/brake-pad/"}
    ]
  }
]
```

## Rendering and deployment

Product routes use server-generated HTML in the existing Vite build shell. The initial response includes metadata, JSON-LD, product name, description, specifications, images, price, availability and published reviews. The same response is served to users and crawlers. React then mounts the interactive application, replacing the initial product body. This is progressive enhancement of product pages, not a migration to full React SSR. Other SPA routes retain their existing rendering strategy.

Required production configuration:

```dotenv
PUBLIC_SITE_URL=https://YOUR_PUBLIC_DOMAIN
BACKEND_URL=https://YOUR_MEDIA_OR_API_DOMAIN
STOREFRONT_DIST=/absolute/path/to/nora/dist
# Optional: serve the complete built SPA from Express:
SERVE_STOREFRONT=true
# Optional: preserve an existing robots file at another location:
# ROBOTS_BASE_FILE=/absolute/path/to/robots-base.txt
```

`PUBLIC_SITE_URL` falls back to existing `FRONTEND_URL`; production URLs must be public HTTPS. `BACKEND_URL` resolves relative image URLs. `STOREFRONT_DIST` defaults to `../nora/dist` relative to the backend. Optional frontend `VITE_PUBLIC_SITE_URL` sets the domain displayed in the admin preview; otherwise it uses the current origin. No credentials or environment files were changed.

Deployment order:

1. Run `npm run migrate:product-seo` in `backend` against the target database.
2. Run `npm run build` in `nora` and include its `dist` directory in the backend release (or mount it at `STOREFRONT_DIST`).
3. Configure the real public URLs and restart Express.
4. For split hosting, proxy **`/shop/<slug>`**, `/sitemap.xml`, `/sitemaps/*`, and `/robots.txt` on the storefront domain to Express. Continue serving `/shop` catalog and frontend assets from the existing frontend host. Keep `/api/*` routes working as before. Proxy every visitor, not only crawler user agents. For unified hosting, use `SERVE_STOREFRONT=true` and route the public domain to Express.
5. Verify an actual public product URL before submitting the sitemap.

Serving the unchanged static SPA fallback for `/shop/<slug>` bypasses this implementation and does **not** satisfy initial-HTML SEO. A missing frontend build or invalid public URL returns 503 rather than a misleading product success page. Development API reads can still run without public URL configuration, using client fallback metadata; that fallback is not the production crawlability solution.

Current product URLs use a trailing slash. Old slugs map by product ID directly to the current URL, avoiding redirect chains. Removed or unpublished products return HTTP 404. Slug changes and current product writes are transactional; unique indexes protect concurrent requests.

## Sitemaps and robots

- `https://YOUR_PUBLIC_DOMAIN/sitemap.xml` is a sitemap index.
- `https://YOUR_PUBLIC_DOMAIN/sitemaps/pages.xml` lists static storefront pages (`/`, `/shop`, `/blog`, `/about`, `/contact`, `/question`) plus published blog posts.
- `https://YOUR_PUBLIC_DOMAIN/sitemaps/products-1.xml` and subsequent files contain up to 1,000 source products each, filtered to indexable self-canonical public URLs.
- `https://YOUR_PUBLIC_DOMAIN/robots.txt` preserves an existing build/configured robots file, or uses safe public-crawling defaults, and adds the absolute sitemap URL.

Noindex, inactive categories/products, deleted products, and canonical duplicates are excluded. Out-of-stock indexable products remain included. Entries are built from the database on each request; `lastmod` uses product `updatedAt`. New eligible products and published blogs appear automatically on the next crawl of the Express sitemap routes. The index supports up to 50,000 child sitemaps. Filtered chunks may be empty. Robots permits product crawling so noindex can be read; robots is not authentication.

### Split hosting (cPanel SPA + separate API)

If the public domain only serves the Vite SPA, Apache rewrites missing paths to `index.html`, so `/sitemap.xml` and `/robots.txt` look like the homepage. Prefer one of:

1. **Proxy** `/sitemap.xml`, `/sitemaps/*`, `/robots.txt` (and `/shop/<slug>`) from the storefront domain to Express with `PUBLIC_SITE_URL` set to the public HTTPS domain.
2. **Static files on the SPA host:** run `npm run sitemap` (or `npm run build`) in `nora` so `public/robots.txt`, `public/sitemap.xml`, and `public/sitemaps/*` are copied into `dist`. Re-run after catalog changes, or schedule the script, if you are not proxying.

Submit **`https://YOUR_PUBLIC_DOMAIN/sitemap.xml`** in Google Search Console (Sitemaps).

## Verification results and remaining deployment work

- Backend: `npm test` — 17 tests passed, including existing Emalls regression tests and real Express/auth/validation/controller requests with isolated persistence doubles.
- Frontend: `node --test tests/product-seo.test.js` — 3 tests passed.
- Targeted ESLint checks for the new SEO component/helpers passed; the production build passed with existing bundle-size/cache-buster warnings.
- The additive migration completed successfully against the configured database.
- `npm run verify:product-seo` performed a read-only HTTP smoke check using the configured real database and built HTML shell. It passed initial metadata uniqueness, JSON-LD parsing, sitemap and robots checks with temporary `https://shop.example.com` / `https://media.example.com` configuration. Those are test placeholders, not deployed URLs. Local configured frontend URLs are not public HTTPS, so production domain settings still need to be supplied.

No product records were created or changed by the live smoke check. Browser interaction and deployed search-engine acceptance have not been verified; API persistence behavior is covered using test doubles, not writes to the user's live catalog.

On deployment:

```sh
curl -i 'https://YOUR_PUBLIC_DOMAIN/shop/ACTUAL_SLUG/'
curl -i 'https://YOUR_PUBLIC_DOMAIN/shop/PREVIOUS_SLUG/'
curl 'https://YOUR_PUBLIC_DOMAIN/sitemap.xml'
curl 'https://YOUR_PUBLIC_DOMAIN/robots.txt'
```

Inspect raw response HTML, before JavaScript: one title, one description, one canonical, correct robots, Product/Breadcrumb JSON-LD, and real product content. Test old slugs with redirects disabled (expect 301), missing products (404), and a noindex product (HTML noindex, absent from sitemap). Verify price/stock after an admin update.

Use the deployed URL in [Google Rich Results Test](https://search.google.com/test/rich-results). In [Search Console URL Inspection](https://support.google.com/webmasters/answer/9012289), run a live test, inspect rendered HTML and canonical selection, and submit `/sitemap.xml`. Product markup and sitemap submission do not guarantee indexing or a rich result. Google's guidance recommends [Product markup in initial HTML](https://developers.google.com/search/docs/appearance/structured-data/product-snippet).
