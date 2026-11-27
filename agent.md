# Implement a Complete Product SEO Management System

Act as a senior full-stack Node.js developer and technical SEO specialist.

Implement a comprehensive, production-ready SEO management system for product pages in my existing e-commerce application.

First, inspect the existing codebase, frontend framework, backend architecture, database schema, product management forms, routing system, and rendering strategy. Follow the existing project conventions and reuse existing components and services.

## 1. Product Management SEO Accordion

Add a new collapsible accordion section named "Search Engine Optimization (SEO)" to both the Add Product and Edit Product pages.

Match the existing UI design system, spacing, typography, dark mode, localization, and responsive behavior.

The SEO section must contain the following fields:

### General SEO

- `metaTitle`: String. Custom SEO page title. Recommended length: 50–60 characters.
- `metaDescription`: String. Custom meta description. Recommended length: 120–160 characters.
- `slug`: String. Unique, URL-friendly product slug. Reuse the existing slug field if available.
- `focusKeyword`: String. Primary target keyword for internal SEO analysis.
- `secondaryKeywords`: Array of strings. Additional target keywords using a tag input component.

Add live character counters for the SEO title and meta description. Treat recommended lengths as guidance rather than strict limits.

### Image SEO

- Add editable alt text for each product image.
- Support alt text for the main product image and gallery images.
- Automatically suggest descriptive alt text based on the product name when no custom alt text is provided.
- Render the actual alt attributes on product images.

### Social Media SEO

Create a nested accordion named "Social Media Settings" containing:

- `ogTitle`: String.
- `ogDescription`: String.
- `ogImage`: Image reference or absolute URL.

Use the existing media picker or image upload component.

If these fields are empty, automatically fall back to the product SEO title, SEO description, and main product image.

### Advanced SEO

Create a nested accordion named "Advanced SEO Settings" containing:

- `canonicalUrl`: Optional absolute URL.
- `index`: Boolean, default true.
- `follow`: Boolean, default true.

Provide explanatory helper text for each setting.

## 2. Google Search Result Preview

Add a live Google search result preview inside the SEO accordion.

Display:

- Website name and favicon.
- Product page URL.
- SEO title.
- Meta description.

Update the preview immediately when the administrator changes any related input.

Support desktop and mobile previews if appropriate.

Make it clear that this is an approximate preview because Google may rewrite titles and descriptions.

## 3. Automatic SEO Fallbacks

All SEO fields should be optional unless required by the existing application.

When custom SEO data is missing, generate sensible fallback values:

- SEO title: Product name + store name.
- Meta description: A clean, concise excerpt from the product description.
- Slug: Generated from the product name using the existing slug system.
- Canonical URL: The absolute public product detail URL.
- Open Graph title: SEO title.
- Open Graph description: SEO description.
- Open Graph image: Main product image.
- Image alt text: A descriptive product image label.
- Index: true for published public products.
- Follow: true.

Strip HTML markup from generated meta descriptions.

Do not overwrite manually entered SEO values when the product is updated.

Support Persian text and Unicode correctly.

## 4. Database and Backend Integration

Extend the existing product model with an SEO object or equivalent fields, following the current database architecture.

Suggested structure:

```json
{
  "seo": {
    "metaTitle": "",
    "metaDescription": "",
    "focusKeyword": "",
    "secondaryKeywords": [],
    "canonicalUrl": "",
    "ogTitle": "",
    "ogDescription": "",
    "ogImage": "",
    "index": true,
    "follow": true
  }
}
```

Reuse existing slug and image models instead of duplicating fields.

Requirements:

- Update product creation and update APIs.
- Update validation schemas and TypeScript types where applicable.
- Return the required SEO fields from product detail APIs.
- Ensure SEO data is correctly saved and retrieved.
- Populate saved SEO data when editing an existing product.
- Maintain backward compatibility with existing products.
- Add safe database migrations if required.
- Validate URLs and sanitize user-provided metadata.
- Restrict SEO management operations to authorized administrators.

## 5. Product Page HTML Metadata

Render dynamic, product-specific SEO metadata in the HTML head of every public product detail page.

Generate the following tags using actual product data:

```html
<title>Product SEO Title</title>

<meta name="description" content="Product SEO Description" />

<meta name="robots" content="index, follow" />

<link rel="canonical" href="https://example.com/products/product-slug" />

<meta property="og:type" content="product" />
<meta property="og:site_name" content="Store Name" />
<meta property="og:title" content="Product Open Graph Title" />
<meta property="og:description" content="Product Open Graph Description" />
<meta property="og:url" content="https://example.com/products/product-slug" />
<meta property="og:image" content="https://example.com/images/product.jpg" />
<meta property="og:image:alt" content="Product Image Description" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="Product SEO Title" />
<meta name="twitter:description" content="Product SEO Description" />
<meta name="twitter:image" content="https://example.com/images/product.jpg" />
<meta name="twitter:image:alt" content="Product Image Description" />
```

Generate the robots directive dynamically based on the index and follow settings.

Ensure that each page has only one title, one canonical URL, and one meta description.

Do not generate a meta keywords tag. Google does not use it as a ranking signal. Focus keywords and secondary keywords are intended for internal SEO analysis only.

## 6. Server-Side Rendering and Crawlability

This is a critical requirement.

Ensure that product metadata and structured data are available in the initial HTML response received by search engine crawlers.

Inspect the existing frontend architecture and implement the appropriate solution:

- Next.js App Router: Use `generateMetadata` and server components where appropriate.
- Next.js Pages Router: Use server-side rendering and the appropriate Head component.
- Nuxt: Use server-rendered SEO metadata.
- Express with templates: Render metadata directly in server-side templates.
- React or Vue SPA: Evaluate SSR, SSG, or prerendering compatible with the existing architecture.

Do not rely exclusively on client-side JavaScript to inject SEO metadata after page load.

Do not migrate the entire application to a different framework without approval. If the current architecture prevents reliable server-rendered SEO, explain the limitation and propose the least disruptive solution.

## 7. Product Structured Data (JSON-LD)

Automatically generate Schema.org Product structured data on every eligible product detail page.

Use actual product data from the database.

Include the following properties whenever applicable:

- `@context`: https://schema.org
- `@type`: Product
- `@id`
- `name`
- `description`
- `image`
- `url`
- `sku`
- `brand`
- `category`
- `gtin`, when available
- `mpn`, when available
- `offers`
- `aggregateRating`, only when genuine ratings exist
- `review`, only when genuine eligible reviews exist

The Offer object should include:

- `@type`: Offer
- `url`
- `price`
- `priceCurrency`
- `availability`
- `itemCondition`, when known
- `seller`, when applicable
- `priceValidUntil`, only when a real expiration date exists

Example:

```json
{
  "@context": "https://schema.org",
  "@type": "Product",
  "@id": "https://example.com/products/product-slug#product",
  "name": "Actual Product Name",
  "description": "Actual Product Description",
  "image": [
    "https://example.com/images/product.jpg"
  ],
  "sku": "ACTUAL-SKU",
  "brand": {
    "@type": "Brand",
    "name": "Actual Brand"
  },
  "offers": {
    "@type": "Offer",
    "url": "https://example.com/products/product-slug",
    "priceCurrency": "IRR",
    "price": 500000000,
    "availability": "https://schema.org/InStock"
  }
}
```

Important pricing requirements:

- The storefront may display prices in Iranian Toman.
- Schema.org priceCurrency must use a valid ISO 4217 currency code.
- Use IRR for Iranian Rial.
- If the actual product price is stored in Toman, multiply it by 10 when generating an IRR-denominated structured data price.
- Never use IRT or TOMAN as an ISO currency code.
- Keep structured data pricing consistent with the actual displayed product price.
- Do not change the existing Emalls API pricing logic, which requires Toman.

Additional requirements:

- Generate availability dynamically from actual inventory.
- Support InStock, OutOfStock, PreOrder, and other applicable availability states.
- Handle product variants using appropriate ProductGroup, Product, or Offer structures when applicable.
- Never generate fake ratings, reviews, brands, identifiers, or prices.
- Omit unavailable optional properties.
- Safely serialize JSON-LD to prevent script injection.
- Keep structured data consistent with visible page content.

## 8. Breadcrumb Structured Data

Implement BreadcrumbList JSON-LD based on the actual product category hierarchy.

Example:

Home → Category → Subcategory → Product

Use real, absolute URLs and correct breadcrumb positions.

Also ensure that the visible breadcrumb navigation matches the structured data.

## 9. Product Page On-Page SEO

Ensure every product detail page includes:

- One clear primary H1 containing the product name.
- Semantic H2 and H3 headings for product descriptions, specifications, and reviews.
- Descriptive image alt attributes.
- Crawlable internal links using standard anchor elements.
- A readable and unique product URL.
- Mobile-friendly layout.
- Accessible semantic HTML.
- Proper image dimensions to reduce layout shifts.
- Optimized image loading.
- Lazy loading for non-critical images.
- Appropriate loading priority for the main above-the-fold product image.

Do not hide important product content from search engine crawlers.

## 10. XML Sitemap

Implement or update the dynamic XML sitemap.

Ensure that:

- All published, indexable, canonical product URLs are included.
- Deleted, unpublished, draft, and noindex products are excluded.
- Non-canonical duplicate URLs are excluded.
- Product URLs are absolute and use the configured public domain.
- The lastmod value reflects meaningful product updates.
- Sitemap entries are updated when products are created, updated, or deleted.
- Large catalogs use sitemap indexes and multiple sitemap files when necessary.

Reuse the existing sitemap implementation if one exists.

Expose the sitemap through an appropriate public URL, such as:

`/sitemap.xml`

## 11. Robots.txt

Implement or update `/robots.txt` without breaking existing crawler rules.

Requirements:

- Allow crawling of public product pages and required frontend assets.
- Prevent unnecessary crawling of appropriate internal or administrative paths.
- Include the absolute sitemap URL.
- Do not accidentally block the entire website.
- Do not block pages solely because they have a noindex directive; crawlers must be able to read that directive.
- Do not treat robots.txt as an authentication or security mechanism.

## 12. Slug and Canonical URL Management

- Ensure product slugs are unique.
- Reuse the existing routing structure.
- Support Persian or English slugs according to existing project conventions.
- Prevent duplicate product URLs.
- Generate self-referencing canonical URLs by default.
- Allow authorized administrators to override the canonical URL.
- Implement permanent 301 redirects from previous product URLs when slugs change.
- Avoid redirect loops and redirect chains.
- Return proper HTTP 404 or 410 responses for removed products where appropriate.
- Prevent unpublished and private products from being publicly exposed.

## 13. SEO Analysis and Validation

Add a lightweight SEO checklist inside the product SEO accordion.

Analyze the following:

- SEO title exists.
- SEO title length is within the recommended range.
- Meta description exists.
- Meta description length is within the recommended range.
- Product slug is valid.
- Focus keyword appears naturally in the SEO title.
- Focus keyword appears naturally in the description.
- Main product image has alt text.
- Product has a meaningful description.
- Canonical URL is valid.
- Product indexing settings are appropriate.

Display Passed, Warning, or Needs Improvement states.

Optionally calculate an internal SEO completeness score from 0 to 100.

This score must be clearly labeled as an internal heuristic, not an official Google ranking score.

Do not encourage keyword stuffing or artificial keyword density targets.

## 14. Performance and Security

- Avoid unnecessary database queries.
- Reuse existing product data when generating metadata.
- Prevent XSS and HTML injection through SEO fields.
- Escape metadata values correctly.
- Validate external image and canonical URLs.
- Ensure cached metadata is invalidated when product information changes.
- Avoid duplicate metadata caused by frontend navigation.
- Preserve existing product management and storefront functionality.
- Do not expose internal or sensitive database fields.

## 15. Testing and Verification

Add tests using the existing project testing framework.

Verify:

- Creating a product with custom SEO data.
- Editing and persisting SEO data.
- Existing products without SEO fields.
- Automatic fallback metadata.
- Persian and Unicode text.
- Correct canonical URLs.
- Index and noindex behavior.
- Unique slugs and slug redirects.
- Valid Product JSON-LD.
- Correct currency conversion.
- Dynamic price and inventory updates.
- Sitemap inclusion and exclusion.
- Initial server-rendered HTML metadata.
- No duplicate title or meta description tags.
- Safe handling of malicious input.

Inspect the actual HTML response using an HTTP client or curl to verify that metadata is present before client-side JavaScript executes.

Provide instructions for validating deployed product pages using Google Rich Results Test and Google Search Console URL Inspection.

## 16. Final Deliverables

Implement the feature directly in the existing application, not as a standalone demo.

After implementation, provide:

1. Summary of created and modified files.
2. Updated database schema.
3. Updated product creation and editing APIs.
4. Description of the new SEO accordion.
5. Example rendered HTML metadata.
6. Example Product and BreadcrumbList JSON-LD.
7. Sitemap and robots.txt URLs.
8. Explanation of SEO fallback behavior.
9. Explanation of the rendering strategy.
10. Actual test results.
11. Any remaining limitations or deployment requirements.

Do not modify unrelated features, introduce unnecessary dependencies, fabricate product data, or break existing APIs.

Start by inspecting the existing codebase and then implement the complete SEO system.