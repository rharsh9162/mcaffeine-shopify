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
- [ ] Capture final Shopify Dev Store screenshots / screen recording (see [part1-theme/TESTING_GUIDE.md](./part1-theme/TESTING_GUIDE.md))
