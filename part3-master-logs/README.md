# Part 3 — Centralized Shopify Store Activity & Audit Log System

## Overview
A multi-store event-driven MVP + architecture walkthrough connecting multiple Shopify stores to a central **MongoDB** audit store and React dashboard.

- **Backend (`backend/`):** Node.js (ESM), Express, **MongoDB (`mongoose`)** with auto-created collections and indexes (`stores`, `webhook_deliveries`, `resource_snapshots`, `activities`), AES-256-GCM token encryption, MongoDB outbox/retry queue, snapshot field-level differ, optional Shopify GraphQL `events` enricher, CSV export, and SSE real-time stream.
- **Dashboard (`dashboard/`):** React + Vite + Tailwind CSS UI displaying IST (`Asia/Kolkata`) timestamps, multi-store & category/action/actor filters, explicit `'Unknown / not supplied by event source'` badges, after-hours IST flags, field-level diff drawer, store connection modal, and delivery queue retry drawer.
- **Architecture & Walkthrough (`docs/`):** [ARCHITECTURE.md](./docs/ARCHITECTURE.md) and redacted [sample-payloads.json](./docs/sample-payloads.json).

---

## Why MongoDB?
Shopify resource payloads, changed fields, and before/after diffs vary dynamically across products, collections, discounts, and CI/CD theme deployments. MongoDB's flexible document model stores arbitrary `previousValues` / `updatedValues` cleanly without schema rigidity while indexing `storeId`, `category`, `action`, `actorType`, and `eventTimestampUtc` (plus supporting native TTL indexes for retention). Mongoose automatically creates the database, collections, and compound unique indexes on startup—zero manual SQL migrations required.

---

## Quick Setup (MongoDB Atlas or Local MongoDB)

### 1. Get a Free MongoDB Atlas Connection String (or use local MongoDB)
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) (or run local MongoDB on `mongodb://127.0.0.1:27017`).
2. Copy your connection string (`MONGODB_URI`). On first startup, Mongoose automatically creates the `mcaffeine_audit_logs` database and all 4 collections (`stores`, `webhook_deliveries`, `resource_snapshots`, `activities`).

### 2. Start the Backend
```bash
cd part3-master-logs/backend
npm install
cp .env.example .env
# Paste your MONGODB_URI, ENCRYPTION_KEY, SHOPIFY_WEBHOOK_SECRET, CI_DEPLOY_SECRET into .env
npm run seed      # Optional: loads 2 sample stores & 4 representative events (tagged simulated=true)
npm run dev
```

### 3. Start the Dashboard
```bash
cd part3-master-logs/dashboard
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`.

---

## API Endpoints Summary

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/health` | `GET` | Health & MongoDB connectivity status |
| `/api/stores/connect` | `POST` | Register/connect a Shopify store (AES-256-GCM encrypts optional credentials) |
| `/api/stores` | `GET` | List connected stores and activity counts (never exposes tokens) |
| `/api/stores/:id/disconnect` | `PATCH` | Mark store as disconnected (blocks new webhooks while preserving logs) |
| `/api/webhooks/shopify` | `POST` | Raw-body HMAC-verified Shopify webhook ingestion -> idempotent outbox queue |
| `/api/webhooks/ci-deploy` | `POST` | Signed Git/CI theme deployment webhook |
| `/api/activities` | `GET` | Paginated, filtered activities with IST timestamps |
| `/api/activities/summary` | `GET` | Summary totals & breakdowns |
| `/api/activities/export` | `GET` | Formula-safe CSV export of filtered logs |
| `/api/activities/stream` | `GET` | Server-Sent Events (SSE) real-time updates |
| `/api/activities/:id` | `GET` | Single activity detail with structured `fieldDiffs` |
| `/api/deliveries` | `GET` | Inspect outbox queue (`pending`, `processed`, `failed`, `dead_letter`) |
| `/api/deliveries/:id/retry` | `POST` | Re-queue a failed or dead-letter delivery |

---

## Required Shopify Scopes & Webhooks (When Connecting Live Dev Store)
- **Webhooks to register in Shopify Admin → Settings → Notifications → Webhooks (API `2026-01`):**
  - `products/create`, `products/update`, `products/delete`
  - `collections/create`, `collections/update`, `collections/delete`
  - `themes/publish`, `themes/update`
- **Optional Admin API Scopes (only needed if enabling `events` GraphQL actor enrichment):**
  - `read_products`, `read_themes`

---

## Running Backend Tests
```bash
cd part3-master-logs/backend
npm test
```
