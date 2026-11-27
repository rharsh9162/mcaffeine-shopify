# Centralized Multi-Store Shopify Master Logs — Production Architecture & Walkthrough

## 1. End-to-End Architecture Diagram

```mermaid
flowchart LR
  subgraph Stores["Connected Shopify Stores (Multi-Tenant)"]
    S1["Store A (Dev/Prod)"]
    S2["Store B (Regional)"]
  end

  subgraph Sources["Event Sources"]
    WH["Shopify Resource Webhooks\n(X-Shopify-Hmac-Sha256)"]
    EV["Shopify Admin GraphQL Events\n(attributeToUser / appTitle)"]
    CI["Git / CI-CD Deploy Webhook\n(X-Deploy-Signature)"]
  end

  subgraph Ingestion["Backend Ingestion & Worker (Node.js + Express)"]
    RAW["Raw-Body HMAC Verifier\n(timingSafeEqual)"]
    OUTBOX["PostgreSQL Outbox Queue\n(webhook_deliveries: pending / retry / dead_letter)"]
    NORM["Normalizer + Snapshot Differ\n(out-of-order timestamp guard)"]
    ENRICH["Optional Actor Enricher"]
  end

  subgraph DB["PostgreSQL (UTC Storage)"]
    T_STORES[("stores\n(AES-256-GCM tokens)")]
    T_SNAP[("resource_snapshots")]
    T_ACT[("activities\n(UTC timestamps, diffs, actor)")]
  end

  subgraph UI["Dashboard & APIs"]
    API["REST API + CSV Export + SSE"]
    DASH["React + Vite Dashboard\n(Asia/Kolkata IST display)"]
  end

  S1 & S2 --> WH
  WH --> RAW --> OUTBOX
  CI --> RAW
  OUTBOX --> NORM
  NORM --> ENRICH
  T_STORES --> ENRICH
  ENRICH <--> EV
  NORM <--> T_SNAP
  NORM --> T_ACT
  T_ACT --> API --> DASH
```

---

## 2. Activity Categories: Implemented vs. Proposed

| Category | Status in MVP | Event Source & Details |
| :--- | :--- | :--- |
| **Products** | **Implemented** | `products/create`, `products/update`, `products/delete` webhooks + snapshot diffing |
| **Collections** | **Implemented** | `collections/create`, `collections/update`, `collections/delete` webhooks + snapshot diffing |
| **Discounts** | **Implemented** | `discounts/create`, `discounts/update`, `discounts/delete` webhooks |
| **Themes & Code** | **Implemented** | `themes/create`, `themes/update`, `themes/publish` + signed `POST /api/webhooks/ci-deploy` |
| **Pages** | **Supported in normalizer** | Normalizes `pages/create`, `pages/update`, `pages/delete` (and Shopify `events` polling where available) |
| **Blogs & Articles** | **Proposed** | Periodic Shopify Admin `events` / `articles` polling or custom app instrumentation |
| **Navigation** | **Proposed** | No dedicated granular menu webhook across all plans; track via Admin `events` polling / custom deployment hooks |
| **Store Settings** | **Proposed** | Limited exposure on standard Shopify plans; partial visibility via `shop/update` webhook + `events` query |
| **Staff & Access** | **Proposed (Plan-dependent)** | Granular staff security/login logs require Shopify Plus Audit Log / Organization-level events where supported |
| **Apps** | **Implemented (via `events`) / Proposed** | `app/uninstalled` webhook + GraphQL `Event.attributeToApp` / `appTitle` enrichment |

---

## 3. Platform Limitations & Honest Coverage Matrix

| Area | Platform Reality | How This System Handles It |
| :--- | :--- | :--- |
| **Staff / Collaborator Attribution** | Standard Shopify resource webhooks (`products/update`, etc.) **do not include** the human user ID or email who clicked Save in Shopify Admin. | Never guesses the store owner. Attempts optional GraphQL `events` enrichment (`attributeToUser`, `attributeToApp`, `appTitle`); when absent, records `actor_type = 'unknown'` and `actor_name = 'Unknown / not supplied by event source'`. |
| **Before / After Values** | Shopify webhooks send the *current* resource state, not a field diff. Deleted webhooks often contain only the resource ID. | Maintains a `resource_snapshots` table per `(store_id, resource_type, resource_id)` to diff subsequent updates accurately. First-seen events are marked `first_seen_baseline` with `previous_values = null` rather than fabricating history. |
| **Theme Editor vs. Git/CI Code** | Shopify theme webhooks indicate theme-level actions (`themes/publish`, `themes/update`) without full Liquid line-by-line diffs. | Separates Admin theme webhooks (`shopify_webhook`) from Git/CI deployment webhooks (`POST /api/webhooks/ci-deploy`), which capture commit SHA, branch, author, and target theme. |
| **100% Admin Coverage** | Shopify does not expose every Admin UI click or setting change via public webhooks on non-Plus stores. | Documents exact supported topics and clearly distinguishes verified webhook sources from proposed polling/Plus integrations. |

---

## 4. Architecture Walkthrough Q&A (Section 3.11)

1. **How do you onboard, authenticate, and disconnect multiple Shopify stores securely?**
   - Production onboarding uses Shopify OAuth 2.0 (Authorization Code Grant) per shop domain, storing tenant-scoped `accessToken` encrypted at rest with **AES-256-GCM** (`src/utils/crypto.js`) and never returning tokens in API responses or logs. In this MVP, `POST /api/stores/connect` validates `*.myshopify.com`, encrypts optional tokens/secrets, and isolates data via `store_id`. Disconnecting (`PATCH /api/stores/:id/disconnect`) rejects further webhook ingestion (`403 STORE_DISCONNECTED`) while preserving historical audit logs per retention policy.
2. **How do you verify, deduplicate, and process webhook deliveries?**
   - Ingestion mounts `express.raw()` before JSON parsing and validates `X-Shopify-Hmac-Sha256` with `crypto.timingSafeEqual`. Deliveries are inserted into `webhook_deliveries` with a unique `(store_id, delivery_id)` constraint (`X-Shopify-Webhook-Id`) inside a single SQL `INSERT ... ON CONFLICT DO NOTHING`, guaranteeing idempotency under Shopify retries and responding within milliseconds (`202 Accepted`).
3. **How do you handle events that arrive late or out of order?**
   - Every activity stores both `event_timestamp_utc` (from the event payload) and `received_at_utc` (ingestion clock), exposing `ingestionDelayMs`. Before updating `resource_snapshots`, `outboxWorker.js` compares `event_timestamp_utc` against `snapshot_updated_at_utc`: if an older event arrives late, the audit record is still persisted chronologically, but the snapshot is **not** overwritten and `diff_status` is marked `unavailable` to prevent corrupting current state.
4. **How do you identify the actor when a webhook lacks user identity?**
   - `actorEnricher.js` checks signed CI/CD headers first, then optionally queries Shopify Admin GraphQL `events(first: 15, sortKey: CREATED_AT, reverse: true)` to check `attributeToApp`, `appTitle`, and `attributeToUser`. When no user identity is exposed, it explicitly records `'Unknown / not supplied by event source'`.
5. **How do you capture theme code changes via Git/CI versus Shopify Admin?**
   - Shopify Admin theme actions arrive via `themes/create|update|publish` webhooks, while version-controlled Liquid deployments post to `POST /api/webhooks/ci-deploy` (signed with `X-Deploy-Signature`) carrying `commitSha`, `branch`, `author`, and `themeName`. Both appear in the unified timeline with distinct `source` badges (`shopify_webhook` vs `ci_cd_pipeline`).
6. **How would you scale ingestion and querying as stores and events grow?**
   - Replace the in-process PostgreSQL poll worker with dedicated stateless worker pods consuming **Amazon SQS / BullMQ** partitioned by `store_id` (preserving per-store ordering while scaling horizontally), switch `activities` to **range-partitioned PostgreSQL tables by month** (`event_timestamp_utc`), use **keyset/cursor pagination** `(event_timestamp_utc, id)` instead of `OFFSET`, and route heavy dashboard analytics/exports to a PostgreSQL read replica.
7. **What data should be retained, for how long, and who can access it?**
   - Hot PostgreSQL retention of 90–180 days with automated archival of older partitions to encrypted object storage (S3 Glacier) for compliance (1–7 years). Minimize PII in webhook payloads (avoid storing customer emails/addresses on product/store audit records), enforce **tenant-scoped RBAC** (merchant admins only see `store_id`s they belong to; Master Auditors require explicit org-level authorization), and protect CSV exports against formula injection.
