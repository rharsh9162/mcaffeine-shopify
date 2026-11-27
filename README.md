# mCaffeine — Shopify Technical Assignment

Full-stack Shopify engineering submission covering:
1. **Part 1 (`part1-theme/`)** — Reusable, multi-instance-safe Shopify Online Store 2.0 Liquid listing section + metafield & Theme Editor configuration.
2. **Part 2 (`part2-product-api/`)** — Node.js (ESM) + Express backend integrating with Shopify Admin GraphQL API (`2026-01`) for product/inventory CRUD and HMAC-verified idempotent webhooks.
3. **Part 3 (`part3-master-logs/`)** — Centralized Multi-Store Shopify Activity & Audit Log MVP (PostgreSQL + Node.js/Express + React/Vite dashboard) with UTC-to-IST conversion, actor-attribution transparency, snapshot diffing, and production architecture walkthrough.

---

## Repository Structure

```text
mcaffeine-shopify/
├── README.md
├── .gitignore
├── part1-theme/                  # Part 1: Shopify Theme Section, Snippets, Assets & Config Docs
├── part2-product-api/            # Part 2: Shopify Admin GraphQL Product & Inventory API
└── part3-master-logs/            # Part 3: Centralized Multi-Store Audit Log System
    ├── backend/                  # Express API, PostgreSQL schema/migrations, retry worker
    ├── dashboard/                # React + Vite + Tailwind centralized audit dashboard
    └── docs/                     # Architecture diagram, walkthrough Q&A, platform limitations
```

---

## Tech Stack & API Versions

| Component | Technology | Notes |
| :--- | :--- | :--- |
| Theme / Storefront | Shopify Liquid, Vanilla JS (Custom Element), Scoped CSS | Online Store 2.0 compatible |
| Backend Runtime | Node.js `v22+` (JavaScript ESM), Express.js | Clean modular service architecture |
| Shopify API | Shopify Admin GraphQL API (`2026-01`) | Cursor pagination, inventory item/location mutations, HMAC webhooks |
| Database (Part 3) | PostgreSQL (`pg` + SQL migrations) | UTC timestamps, outbox/retry table, resource snapshots |
| Dashboard (Part 3) | React, Vite, Tailwind CSS | IST (`Asia/Kolkata`) display, filters, field diffs, CSV export |

*(Detailed setup instructions, scopes, `.env.example`, testing steps, and known limitations are maintained in each part's README and updated as each phase is completed.)*
