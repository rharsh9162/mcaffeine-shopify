# mCaffeine — Shopify Technical Assignment

Full-stack Shopify engineering submission covering all three parts of the Candidate Brief:
1. **[Part 1 (`part1-theme/`)](./part1-theme/README.md)** — Reusable, multi-instance-safe Shopify Online Store 2.0 Liquid listing section + metafield & Theme Editor configuration.
2. **[Part 2 (`part2-product-api/`)](./part2-product-api/README.md)** — Node.js (ESM) + Express backend integrating with Shopify Admin GraphQL API (`2026-01`) for product/variant/inventory management and HMAC-verified idempotent webhooks.
3. **[Part 3 (`part3-master-logs/`)](./part3-master-logs/README.md)** — Centralized Multi-Store Shopify Activity & Audit Log MVP (MongoDB + Node.js/Express + React/Vite dashboard) with auto-created collections, UTC-to-IST conversion, actor-attribution transparency, snapshot diffing, and production architecture walkthrough.

---

## Repository Structure

```text
mcaffeine-shopify/
├── README.md
├── .gitignore
├── part1-theme/                  # Part 1: Shopify Theme Section, Snippets, Assets & Guides
│   ├── sections/multipurpose-listing.liquid
│   ├── snippets/multipurpose-card.liquid
│   ├── assets/multipurpose-listing.css
│   ├── assets/multipurpose-listing.js
│   ├── docs/index.example.json
│   ├── README.md
│   └── TESTING_GUIDE.md
├── part2-product-api/            # Part 2: Shopify Admin GraphQL Product & Inventory API
│   ├── src/
│   ├── tests/api.test.js
│   ├── postman/mcaffeine-shopify-part2.postman_collection.json
│   ├── .env.example
│   └── README.md
└── part3-master-logs/            # Part 3: Centralized Multi-Store Audit Log System
    ├── backend/                  # Express API, Mongoose auto-created collections, outbox worker, tests
    ├── dashboard/                # React + Vite + Tailwind CSS audit log dashboard
    ├── docs/                     # Architecture diagram, walkthrough Q&A, sample payloads
    └── README.md
```

---

## Shopify API Version & Required Scopes

- **Shopify Admin GraphQL & Webhook API Version:** `2026-01`
- **Part 2 Required Scopes (Least Privilege):**
  - `read_products`, `write_products`, `read_inventory`, `write_inventory`, `read_locations`
- **Part 3 Webhook Topics & Optional Scopes:**
  - Webhooks: `products/create`, `products/update`, `products/delete`, `collections/create`, `collections/update`, `collections/delete`, `themes/publish`, `themes/update`
  - Optional GraphQL `events` enrichment scopes: `read_products`, `read_themes`

---

## Quick Verification Commands

```bash
# Part 2: Run automated API, GraphQL orchestration, retry, HMAC, and idempotency tests
cd part2-product-api && npm install && npm test

# Part 3 Backend: Run automated normalization, snapshot diff, IST, crypto, CSV, and webhook tests
cd part3-master-logs/backend && npm install && npm test

# Part 3 Dashboard: Build production React + Vite bundle
cd part3-master-logs/dashboard && npm install && npm run build
```

---

## Submission Checklist
- [x] Part 1 Liquid section, snippet, scoped CSS/JS, template JSON example, and metafield/performance docs
- [x] Part 2 Node.js GraphQL product/inventory API, `.graphql` operations, Postman collection, `.env.example`, and automated tests
- [x] Part 3 MongoDB models (auto-created collections), multi-store ingestion + outbox/retry worker, React dashboard, architecture diagram, walkthrough Q&A, and platform limitations matrix
- [x] Zero live credentials or secrets committed (`.env` gitignored; `.env.example` templates provided)
- [x] Capture final Shopify Dev Store screenshots / screen recording (included in [SHOPIFY Screenshots/](./SHOPIFY%20Screenshots/))

---

## Submission Screenshots

### Part 1 — Shopify Storefront & Theme Editor (`SHOPIFY Screenshots/Shopify Store/`)

#### 1. Products Listing Mode (Desktop) — `Screenshot (44).png`
Displays `Featured Gear` with 4 product cards in a row, Sale badge, compare-at strikethrough pricing, CTA button, and Prev/Next slider navigation.  
File: [Screenshot (44).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(44).png)

![Part 1 Products Mode Desktop](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(44).png)

#### 2. Collections Listing Mode (Desktop) — `Screenshot (45).png`
Displays `Shop by Collection` dynamically rendering `Hydrogen` and `Automated Collection` cards with collection images and links.  
File: [Screenshot (45).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(45).png)

![Part 1 Collections Mode Desktop](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(45).png)

#### 3. Pages Listing Mode with Custom Images (Desktop) — `Screenshot (46).png`
Displays `Helpful Resources` rendering `page_item` blocks (`Your Privacy Choices`, `Shipping & Warranty Guide`, `Our Craft & Story`) with custom featured images and excerpts.  
File: [Screenshot (46).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(46).png)

![Part 1 Pages Mode Custom Images](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(46).png)

#### 4. Pages Listing Mode Missing-Image Fallback (Desktop) — `Screenshot 2026-11-28 113336.png`
Demonstrates graceful fallback to clean inline SVG placeholders when pages do not have custom images configured.  
File: [Screenshot 2026-11-28 113336.png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%202026-11-28%20113336.png)

![Part 1 Pages Mode SVG Fallback](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%202026-11-28%20113336.png)

#### 5. Theme Editor Empty-State Guard (`request.design_mode`) — `Screenshot (47).png`
Shows the helpful configuration prompt inside the Theme Editor when no items are selected yet, while collapsing cleanly on the live storefront.  
File: [Screenshot (47).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(47).png)

![Part 1 Theme Editor Empty State](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(47).png)

#### 6. Mobile Responsive Horizontal Slider — `Screenshot (48).png`
Shows `Shop by Collection` on a mobile viewport with `1.25` peek-next card sizing, touch swipe track, Prev/Next buttons, and zero horizontal page overflow.  
File: [Screenshot (48).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(48).png)

![Part 1 Mobile Slider View](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(48).png)

#### 7. Linked Page View (Mobile) — `Screenshot (49).png`
Shows the `Shipping & Warranty Guide` destination page rendered on mobile when clicking a page card.  
File: [Screenshot (49).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(49).png)

![Part 1 Page Mobile View](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(49).png)

#### 8. Linked Page View (Desktop) — `Screenshot (54).png`
Shows the `Our Craft & Story` destination page rendered on desktop.  
File: [Screenshot (54).png](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(54).png)

![Part 1 Page Desktop View](./SHOPIFY%20Screenshots/Shopify%20Store/Screenshot%20(54).png)

---

### Part 2 — Backend GraphQL Product API & Postman (`SHOPIFY Screenshots/Postman Testing/`)

#### 1. Health Check (`GET /health`) — `Screenshot (55).png`
Verifies the Part 2 Express server is running with Shopify Admin API `2026-01` configured (`shopConfigured: true`).  
File: [Screenshot (55).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(55).png)

![Part 2 Health Check](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(55).png)

#### 2. List Products (`GET /api/products?limit=10&status=ACTIVE`) — `Screenshot (56).png`
Fetches live products from `mcaffeine-assignment-dev.myshopify.com` via Shopify Admin GraphQL with cursor pagination and status filtering.  
File: [Screenshot (56).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(56).png)

![Part 2 GET Products](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(56).png)

#### 3. Create Product (`POST /api/products`) — `Screenshot (57).png`
Shows the product creation payload configuring title, descriptionHtml, vendor, productType, tags, status, pricing, SKU, and initial inventory quantity.  
File: [Screenshot (57).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(57).png)

![Part 2 POST Create Product](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(57).png)

#### 4. Update Product, Price & Inventory (`PUT /api/products/:id`) — `Screenshot (58).png`
Shows partial product update payload modifying title, status (`ACTIVE`), variant price, and inventory quantity via `InventoryItem` + `Location`.  
File: [Screenshot (58).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(58).png)

![Part 2 PUT Update Product](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(58).png)

#### 5. Signed `products/update` Webhook (`POST /api/webhooks/products-update`) — `Screenshot (59).png`
Demonstrates the Postman Pre-request HMAC-SHA256 signing flow and raw-body verification payload.  
File: [Screenshot (59).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(59).png)

![Part 2 POST Signed Webhook](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(59).png)

#### 6. Recorded Webhook Events (`GET /api/webhooks/events`) — `Screenshot (60).png`
Returns `200 OK` listing the deduplicated `products/update` webhook delivery stored by the API.  
File: [Screenshot (60).png](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(60).png)

![Part 2 GET Webhook Events](./SHOPIFY%20Screenshots/Postman%20Testing/Screenshot%20(60).png)

---

### Part 3 — Centralized Master Audit Logs Dashboard (`SHOPIFY Screenshots/Shopify Master Audit Logs/`)

#### 1. Master Audit Logs Dashboard Overview — `Screenshot (50).png`
Displays the `SSE Live` badge, KPI summary cards (`6` logged activities, `2` connected stores, `3` unattributed events, `1` after-hours IST event), multi-filter controls, and live audit table.  
File: [Screenshot (50).png](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(50).png)

![Part 3 Dashboard Overview](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(50).png)

#### 2. Multi-Store Activity Stream & Attribution Badges — `Screenshot (51).png`
Displays events across `mCaffeine India Dev` and `mCaffeine UAE Sandbox` with `Asia/Kolkata (IST)` timestamps, `Outside IST window` flag, explicit `Unknown / not supplied by event source` badges, `app`, `human_staff`, and `deployment_system` actors.  
File: [Screenshot (51).png](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(51).png)

![Part 3 Multi-Store Activity Table](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(51).png)

#### 3. Webhook Outbox & Retry Queue Drawer — `Screenshot (52).png`
Displays the MongoDB-backed `webhook_deliveries` queue tracking `processed` deliveries, delivery IDs, and retry counts (`0/3`).  
File: [Screenshot (52).png](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(52).png)

![Part 3 Delivery Queue Drawer](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(52).png)

#### 4. Activity Detail & Field-Level Diff Drawer — `Screenshot (53).png`
Displays UTC & IST timestamps, `2329 ms` ingestion delay, honest incomplete-attribution explanation, and before/after diffs across `title`, `status`, and `variants` (`price: 449.00 -> 399.00`, `inventory_quantity: 15 -> 25`).  
File: [Screenshot (53).png](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(53).png)

![Part 3 Activity Detail Diff Drawer](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%20(53).png)

#### 5. Connect Shopify Store Modal — `Screenshot 2026-11-28 114824.png`
Displays multi-tenant store onboarding with AES-256-GCM encrypted Admin API token and optional store-specific webhook secret fields.  
File: [Screenshot 2026-11-28 114824.png](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%202026-11-28%20114824.png)

![Part 3 Connect Store Modal](./SHOPIFY%20Screenshots/Shopify%20Master%20Audit%20Logs/Screenshot%202026-11-28%20114824.png)
