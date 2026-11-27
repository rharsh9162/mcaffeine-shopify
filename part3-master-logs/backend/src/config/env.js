import dotenv from 'dotenv';

dotenv.config();

export function loadConfig(overrides = {}) {
  return {
    port: Number(overrides.port ?? process.env.PORT ?? 4002),
    nodeEnv: overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development',
    corsOrigin: overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    databaseUrl: (overrides.databaseUrl ?? process.env.DATABASE_URL ?? '').trim(),
    pgSsl: (overrides.pgSsl ?? process.env.PG_SSL ?? 'true').toLowerCase() !== 'false',
    encryptionKey: (overrides.encryptionKey ?? process.env.ENCRYPTION_KEY ?? '').trim(),
    shopifyWebhookSecret: (overrides.shopifyWebhookSecret ?? process.env.SHOPIFY_WEBHOOK_SECRET ?? '').trim(),
    ciDeploySecret: (overrides.ciDeploySecret ?? process.env.CI_DEPLOY_SECRET ?? '').trim(),
    shopifyApiVersion: (overrides.shopifyApiVersion ?? process.env.SHOPIFY_API_VERSION ?? '2026-01').trim(),
    enableEventEnrichment:
      (overrides.enableEventEnrichment ?? process.env.ENABLE_SHOPIFY_EVENT_ENRICHMENT ?? 'true').toLowerCase() === 'true',
    workerPollIntervalMs: Number(overrides.workerPollIntervalMs ?? process.env.WORKER_POLL_INTERVAL_MS ?? 3000),
    maxDeliveryRetries: Number(overrides.maxDeliveryRetries ?? process.env.MAX_DELIVERY_RETRIES ?? 3),
    approvedWindowStartIst: overrides.approvedWindowStartIst ?? process.env.APPROVED_WINDOW_START_IST ?? '09:00',
    approvedWindowEndIst: overrides.approvedWindowEndIst ?? process.env.APPROVED_WINDOW_END_IST ?? '21:00',
  };
}
