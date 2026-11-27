-- Part 3: Centralized Multi-Store Shopify Activity & Audit Log Schema
-- All timestamps are stored in UTC (TIMESTAMPTZ) and formatted to Asia/Kolkata (IST) for display.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name TEXT NOT NULL,
  shop_domain TEXT NOT NULL UNIQUE,
  installation_status TEXT NOT NULL DEFAULT 'connected'
    CHECK (installation_status IN ('connected', 'disconnected', 'paused')),
  encrypted_token TEXT,
  webhook_secret_encrypted TEXT,
  token_reference TEXT,
  api_version TEXT NOT NULL DEFAULT '2026-01',
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'shopify_webhook',
  delivery_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  headers JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (processing_status IN ('pending', 'processing', 'processed', 'failed', 'dead_letter')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  error_summary TEXT,
  received_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at_utc TIMESTAMPTZ,
  CONSTRAINT uq_store_delivery UNIQUE (store_id, delivery_id)
);

CREATE INDEX IF NOT EXISTS idx_deliveries_queue
  ON webhook_deliveries (processing_status, next_retry_at);

CREATE TABLE IF NOT EXISTS resource_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  snapshot_updated_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_resource_snapshot UNIQUE (store_id, resource_type, resource_id)
);

CREATE TABLE IF NOT EXISTS activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  delivery_id UUID REFERENCES webhook_deliveries(id) ON DELETE SET NULL,
  source_event_id TEXT NOT NULL,
  category TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  resource_name TEXT NOT NULL,
  action TEXT NOT NULL,
  description TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT NOT NULL DEFAULT 'Unknown / not supplied by event source',
  actor_type TEXT NOT NULL DEFAULT 'unknown'
    CHECK (actor_type IN ('human_staff', 'collaborator', 'app', 'api_integration', 'deployment_system', 'unknown')),
  attribution_complete BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL DEFAULT 'shopify_webhook',
  changed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  previous_values JSONB,
  updated_values JSONB,
  diff_status TEXT NOT NULL DEFAULT 'unavailable'
    CHECK (diff_status IN ('available', 'first_seen_baseline', 'unavailable')),
  outside_deployment_window BOOLEAN NOT NULL DEFAULT FALSE,
  event_timestamp_utc TIMESTAMPTZ NOT NULL,
  received_at_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_activities_store_time
  ON activities (store_id, event_timestamp_utc DESC);
CREATE INDEX IF NOT EXISTS idx_activities_category_action
  ON activities (category, action, actor_type);
CREATE INDEX IF NOT EXISTS idx_activities_resource
  ON activities (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_activities_event_time
  ON activities (event_timestamp_utc DESC);
