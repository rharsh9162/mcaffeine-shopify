# Part 2 — Shopify Product Management API (Node.js, GraphQL & Webhooks)

## Overview
A production-structured Node.js (ESM) + Express backend integrating with the **Shopify Admin GraphQL API (`2026-01`)** for product/variant/inventory management and **HMAC-SHA256 verified, idempotent webhook processing**.

---

## Shopify API Version & Required Scopes
- **Pinned API Version:** `2026-01` (`SHOPIFY_API_VERSION=2026-01`)
- **Required Admin API Scopes (Least Privilege):**
  - `read_products` — `products`, `product` queries
  - `write_products` — `productCreate`, `productUpdate`, `productVariantsBulkCreate`, `productVariantsBulkUpdate`
  - `read_inventory` — reading `inventoryItem` and `inventoryLevels`
  - `write_inventory` — `inventoryActivate`, `inventorySetQuantities`, `inventoryAdjustQuantities`
  - `read_locations` — resolving active fulfillment locations (`locations` query)

---

## API Version-Specific Decisions & Inventory Model
1. **Product vs. Variant vs. Inventory Separation (`2026-01`)**
   - `productCreate` and `productUpdate` accept `product: ProductCreateInput!` / `product: ProductUpdateInput!` and only mutate product-level fields (`title`, `descriptionHtml`, `vendor`, `productType`, `tags`, `status`).
   - Variant prices, compare-at prices, and SKUs are updated through `productVariantsBulkCreate` / `productVariantsBulkUpdate` (replacing deprecated single-variant REST/GraphQL mutation fields).
   - **Inventory is NOT set on the variant object.** Instead, each variant links to an `InventoryItem` (`variant.inventoryItem.id`). Stock changes resolve a `Location` (`gid://shopify/Location/...`) and call:
     - `inventorySetQuantities` (for absolute quantities, passing `changeFromQuantity: null` or optimistic CAS expected value, plus `@idempotent(key: $idempotencyKey)`), falling back to `inventoryActivate` if the item is not yet stocked at that location.
     - `inventoryAdjustQuantities` (for signed `delta` adjustments with `@idempotent`).
2. **Throttling & Transient Error Handling**
   - `src/services/shopifyClient.js` retries HTTP `429`, HTTP `5xx`, transient network failures, and GraphQL `THROTTLED` errors using `Retry-After`, Shopify `extensions.cost.throttleStatus` (`currentlyAvailable` / `restoreRate`), and exponential backoff with jitter.
3. **Raw-Body Webhook Verification & Idempotency**
   - `/api/webhooks` is mounted with `express.raw({ type: 'application/json' })` *before* `express.json()` so HMAC-SHA256 is computed over the exact raw request bytes (`crypto.timingSafeEqual`).
   - Deliveries are deduplicated by `X-Shopify-Webhook-Id` (or SHA-256 fallback digest) in `src/services/webhookStore.js`.
4. **Redacted Logging**
   - `src/utils/logger.js` automatically redacts `accessToken`, `webhookSecret`, `shpat_*` tokens, `email`, and `phone` fields.

---

## Folder Structure
```text
part2-product-api/
├── .env.example
├── package.json
├── postman/
│   └── mcaffeine-shopify-part2.postman_collection.json
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/env.js
│   ├── graphql/
│   │   ├── products.graphql
│   │   └── inventory.graphql
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   ├── validate.js
│   │   └── verifyWebhookHmac.js
│   ├── routes/
│   │   ├── products.routes.js
│   │   └── webhooks.routes.js
│   ├── services/
│   │   ├── productService.js
│   │   ├── shopifyClient.js
│   │   └── webhookStore.js
│   └── utils/
│       ├── graphqlLoader.js
│       ├── logger.js
│       └── shopifyId.js
└── tests/
    └── api.test.js
```

---

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   cd part2-product-api
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Fill in your development store values in `.env`:
   - `SHOPIFY_SHOP_DOMAIN` (e.g. `mcaffeine-assignment-dev.myshopify.com`)
   - `SHOPIFY_ADMIN_ACCESS_TOKEN` (from your Shopify Custom App)
   - `SHOPIFY_WEBHOOK_SECRET` (your Custom App API secret key or webhook signing secret)
3. **Run automated tests (no live store required):**
   ```bash
   npm test
   ```
4. **Start the server:**
   ```bash
   npm run dev
   ```

---

## Endpoints Reference

| Method & Path | Description |
| :--- | :--- |
| `GET /health` | Service health and configuration check (does not expose secrets). |
| `GET /api/products` | Query params: `limit` (1–100), `after` (cursor), `status` (`ACTIVE\|DRAFT\|ARCHIVED`), `search`. Returns normalized products + `pageInfo`. |
| `POST /api/products` | Creates a product (`ProductCreateInput`), configures single or multiple variants, and activates/sets inventory at the target/primary location. |
| `PUT /api/products/:id` | Accepts numeric ID or GID. Updates product attributes, variant pricing/SKU, and sets (`inventoryQuantity`) or adjusts (`inventoryDelta`) inventory via `InventoryItem` + `Location`. |
| `POST /api/webhooks/products-update` | Verifies `X-Shopify-Hmac-Sha256` over raw body, validates payload, and deduplicates by `X-Shopify-Webhook-Id`. |
| `GET /api/webhooks/events` | Lists recent deduplicated webhook deliveries recorded by the service. |

---

## How to Get Shopify Admin API Credentials & Test Webhooks

### Option A — Shopify Dev Dashboard (2026 Flow, Recommended)
1. Go to [partners.shopify.com](https://partners.shopify.com/) → **Apps** (or **Dev Dashboard** at `dev.shopify.com`) → **Create app**.
2. Under **Configuration / Versions → Access Scopes**, add:
   `read_products,write_products,read_inventory,write_inventory,read_locations`
   then **Release** and **Install** the app on `mcaffeine-assignment-dev.myshopify.com`.
3. In the app's **Settings** page, copy **Client ID** and **Client Secret** into `part2-product-api/.env` (`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, and `SHOPIFY_WEBHOOK_SECRET`). The server automatically exchanges and caches 24-hour tokens via `/admin/oauth/access_token`.

### Option B — Legacy Admin Custom App (if enabled in your store)
1. In Shopify Admin, go to **Settings → Apps and sales channels → Develop apps → Create an app**.
2. Configure the 5 Admin API scopes above, **Install app**, and copy `SHOPIFY_ADMIN_ACCESS_TOKEN` (`shpat_...`) and `SHOPIFY_WEBHOOK_SECRET` into `.env`.

### Registering Live Webhooks
4. Expose port `4001` via Cloudflare Tunnel (`npx cloudflared tunnel --url http://localhost:4001`) or `ngrok http 4001`, then go to **Settings → Notifications → Webhooks → Create webhook**:
   - Event: **Product update** (`products/update`)
   - Format: **JSON**
   - URL: `https://<your-tunnel-url>/api/webhooks/products-update`
   - Webhook API version: `2026-01`
5. You can also import [postman/mcaffeine-shopify-part2.postman_collection.json](./postman/mcaffeine-shopify-part2.postman_collection.json) into Postman—the webhook request includes a Pre-request script that automatically signs `X-Shopify-Hmac-Sha256`.
