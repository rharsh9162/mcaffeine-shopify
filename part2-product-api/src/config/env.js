import dotenv from 'dotenv';

dotenv.config();

/**
 * Loads and normalizes runtime configuration from environment variables.
 * Never exposes or logs raw tokens or secrets.
 */
export function loadConfig(overrides = {}) {
  const port = Number(overrides.port ?? process.env.PORT ?? 4001);
  const shopDomain = (overrides.shopDomain ?? process.env.SHOPIFY_SHOP_DOMAIN ?? '').trim();
  const accessToken = (overrides.accessToken ?? process.env.SHOPIFY_ADMIN_ACCESS_TOKEN ?? '').trim();
  const webhookSecret = (overrides.webhookSecret ?? process.env.SHOPIFY_WEBHOOK_SECRET ?? '').trim();
  const apiVersion = (overrides.apiVersion ?? process.env.SHOPIFY_API_VERSION ?? '2026-01').trim();
  const defaultLocationId = (overrides.defaultLocationId ?? process.env.SHOPIFY_DEFAULT_LOCATION_ID ?? '').trim();
  const maxRetries = Number(overrides.maxRetries ?? process.env.SHOPIFY_MAX_RETRIES ?? 3);
  const webhookStorePath = (overrides.webhookStorePath ?? process.env.WEBHOOK_STORE_PATH ?? './data/webhook-events.json').trim();

  return {
    port: Number.isFinite(port) ? port : 4001,
    nodeEnv: process.env.NODE_ENV || 'development',
    shopDomain,
    accessToken,
    webhookSecret,
    apiVersion,
    defaultLocationId,
    maxRetries: Number.isFinite(maxRetries) ? maxRetries : 3,
    webhookStorePath,
  };
}

export function assertShopifyApiConfig(config) {
  const missing = [];
  if (!config.shopDomain) missing.push('SHOPIFY_SHOP_DOMAIN');
  if (!config.accessToken) missing.push('SHOPIFY_ADMIN_ACCESS_TOKEN');

  if (missing.length > 0) {
    const error = new Error(
      `Missing required Shopify configuration: ${missing.join(', ')}. Configure them in .env before calling Shopify Admin API.`
    );
    error.statusCode = 500;
    error.code = 'MISSING_SHOPIFY_CONFIG';
    throw error;
  }
}
