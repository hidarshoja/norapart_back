# Implement an Emalls Product Feed API in My Existing Node.js Application

Act as a senior Node.js backend engineer. Implement a production-ready product feed API for integrating my existing e-commerce application with Emalls (emalls.ir), following the official Emalls product listing API specification described below.

## 1. Analyze the Existing Project

Before writing any code:

- Inspect the existing project structure, architecture, and dependencies.
- Identify the framework, database, ORM, product models, category models, inventory system, and pricing logic.
- Identify how product URLs, image URLs, discounts, colors, warranties, and availability are currently managed.
- Follow the existing coding conventions and architectural patterns.
- Reuse existing models, services, utilities, and business logic whenever possible.
- Do not create a separate application or unnecessarily modify the existing database schema.
- Use JavaScript or TypeScript according to the existing project.

## 2. Create the API Endpoint

Create a dedicated Emalls product feed endpoint.

Suggested route:

`GET /api/emalls/products?page=1&item_per_page=50`

The official Emalls specification allows GET or POST. Implement GET as the primary method.

The endpoint must accept the following query parameters:

- `page`: Integer, starting from 1. Default: 1.
- `item_per_page`: Integer representing the requested number of products per page. Default: 50.

Validate both parameters and implement efficient database-level pagination.

The response Content-Type must be:

`application/json; charset=utf-8`

## 3. Required Response Structure

Return the response using exactly the following JSON structure:

```json
{
  "success": true,
  "products": [
    {
      "title": "گوشی موبایل سامسونگ",
      "id": "585441",
      "price": 50000000,
      "old_price": 51500000,
      "category": "گوشی موبایل",
      "image": "https://your-site.com/images/product.jpg",
      "color": "مشکی",
      "guarantee": "گارانتی شرکتی",
      "is_available": true,
      "url": "https://your-site.com/products/product-slug"
    }
  ],
  "total_items": 150,
  "pages_count": 3,
  "item_per_page": 50,
  "page_num": 1
}
```

### Root-Level Fields

| Field | Type | Required |
|---|---|---|
| success | Boolean | No |
| products | Array of objects | Yes |
| total_items | Integer | No |
| pages_count | Integer | Yes |
| item_per_page | Integer | No |
| page_num | Integer | No |

Include all root-level fields for completeness.

## 4. Product Field Mapping

Each product must follow the exact Emalls field names and data types:

| Field | Type | Required | Description |
|---|---|---|---|
| title | String | Yes | Actual product name |
| id | String | No | Unique product identifier in our system |
| price | Integer | Yes | Current selling price in Iranian Toman |
| old_price | Nullable Integer | No | Original price before discount, in Toman |
| category | String | Yes | Product category name |
| image | String | Yes | Absolute URL of the main product image |
| color | String | No | Product color name |
| guarantee | String | No | Product warranty description |
| is_available | Boolean | Yes | Current product availability |
| url | String | Yes | Absolute URL of the product detail page |

Map these fields dynamically from the existing database and business logic.

Do not return hardcoded or mock product data.

## 5. Pricing Rules

- All prices must be returned as integers in Iranian Toman.
- Inspect the existing pricing system to determine whether prices are stored in Rial or Toman.
- If prices are stored in Rial, convert them to Toman by dividing by 10.
- Do not perform currency conversion if prices are already stored in Toman.
- The `price` field must represent the actual current selling price.
- The `old_price` field must represent the original price before discount.
- If no discount exists, return `null` for `old_price` or omit the optional field.
- Reuse the existing pricing and discount calculation logic.
- Never return formatted price strings, currency symbols, or thousands separators.

## 6. Product Availability

Determine `is_available` using the existing inventory and product availability logic.

- Return `true` when the product is currently available for purchase.
- Return `false` when the product is unavailable or out of stock.
- Include published out-of-stock products with `is_available: false`.
- Exclude deleted, unpublished, hidden, and draft products.
- Do not return availability as a string or integer.

If the application supports product variants, inspect how variant-specific prices, colors, inventory, and URLs are managed. Choose a consistent mapping that reflects the actual purchasable product and document the chosen approach.

## 7. Product and Image URLs

- Return absolute, publicly accessible HTTPS URLs.
- Use the existing public storefront URL configuration.
- Reuse existing product slug and URL generation logic.
- Use the main product image.
- Support existing CDN or object storage configurations.
- Do not return relative paths, localhost URLs, admin URLs, or temporary signed URLs.
- Do not expose internal file system paths.

If necessary, introduce a configurable environment variable such as `PUBLIC_SITE_URL`, following the existing configuration conventions.

## 8. Pagination

Implement pagination at the database level.

Use the following calculation:

```javascript
const offset = (page - 1) * itemPerPage;
const pagesCount = Math.ceil(totalItems / itemPerPage);
```

Requirements:

- `total_items` must represent the total number of eligible products before pagination.
- `pages_count` must represent the total number of pages.
- `page_num` must represent the requested page.
- `item_per_page` must represent the effective page size.
- Use deterministic sorting with a unique and stable ordering key.
- Avoid duplicate or missing products across pages when the underlying dataset is unchanged.
- Return an empty products array when the requested page exceeds the available pages.
- Return `pages_count: 0` when no eligible products exist.

## 9. Architecture and Performance

Follow the existing application architecture.

Where appropriate, separate responsibilities into:

- Route
- Controller
- Service
- Repository or database query layer
- Product response mapper
- Query parameter validation

Additional requirements:

- Avoid N+1 database queries.
- Fetch only the necessary database fields.
- Load related categories, images, inventory, and variants efficiently.
- Do not load the entire product catalog into memory.
- Preserve compatibility with existing APIs and application features.
- Avoid unnecessary dependencies.
- Add caching only if it does not cause outdated pricing or availability information.

## 10. Security and Error Handling

- Make the endpoint accessible to the Emalls crawler without requiring customer authentication.
- Do not expose sensitive product information, supplier costs, internal metadata, credentials, or customer data.
- Validate and sanitize all query parameters.
- Use the existing error-handling and logging mechanisms.
- Return appropriate HTTP status codes for invalid requests and server errors.
- Do not expose stack traces or database errors.
- If implementing rate limiting, ensure that legitimate Emalls crawling is not disrupted.
- Do not introduce authentication requirements that could prevent Emalls from accessing the feed.

## 11. Testing

Add tests using the project's existing testing framework.

Cover the following scenarios:

- Successful product feed request.
- Default pagination parameters.
- Custom page and page size.
- Invalid pagination parameters.
- Empty product catalog.
- Out-of-range page number.
- Discounted and non-discounted products.
- Available and unavailable products.
- Rial-to-Toman conversion when applicable.
- Absolute product and image URLs.
- Persian Unicode characters.
- Correct JSON field names and data types.
- Exclusion of unpublished and deleted products.

## 12. Documentation and Deliverables

After implementation:

1. Provide a summary of all created and modified files.
2. Explain how existing database fields are mapped to Emalls fields.
3. Document any new environment variables.
4. Provide the final API endpoint URL.
5. Provide example cURL commands.
6. Provide an example JSON response.
7. Explain how pricing, inventory, and product variants are handled.
8. Run the relevant tests and report their actual results.
9. Report any missing required product fields or unresolved integration issues.

## Important Constraints

- Implement the feature directly inside my existing Node.js application.
- Do not just provide example code or a theoretical implementation.
- Do not change unrelated application features.
- Do not invent database fields or business logic.
- Do not rename the Emalls response fields.
- Do not wrap the response inside another `data` object.
- Maintain strict compatibility with the official Emalls JSON specification.
- Preserve Persian product names and category names.
- If a required field cannot be mapped reliably, report the issue instead of fabricating a value.

Start by inspecting the existing codebase, then implement the complete integration, run the tests, and document the result.