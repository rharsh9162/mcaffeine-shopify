import { assertShopifyApiConfig } from '../config/env.js';
import { logger } from '../utils/logger.js';

export class ShopifyApiError extends Error {
  constructor(message, { statusCode = 502, code = 'SHOPIFY_API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ShopifyApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt, retryAfterHeader, throttleStatus) {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 15000);
    }
  }
  if (throttleStatus && throttleStatus.currentlyAvailable < 100 && throttleStatus.restoreRate > 0) {
    const needed = 100 - throttleStatus.currentlyAvailable;
    const waitSec = Math.ceil(needed / throttleStatus.restoreRate);
    return Math.min(Math.max(waitSec * 1000, 500), 10000);
  }
  const base = 400 * 2 ** attempt;
  const jitter = Math.floor(Math.random() * 250);
  return Math.min(base + jitter, 10000);
}

/**
 * Creates a Shopify Admin GraphQL client with automatic cost-aware throttle
 * backoff and transient network/5xx retries.
 */
export function createShopifyClient(config, { fetchFn = fetch, sleepFn = sleep } = {}) {
  async function graphql(query, variables = {}, { operationName = 'GraphQLOperation' } = {}) {
    assertShopifyApiConfig(config);

    const endpoint = `https://${config.shopDomain}/admin/api/${config.apiVersion}/graphql.json`;
    const maxRetries = Math.max(0, config.maxRetries ?? 3);

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      let response;
      try {
        response = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': config.accessToken,
          },
          body: JSON.stringify({ query, variables }),
        });
      } catch (networkErr) {
        if (attempt < maxRetries) {
          const delayMs = computeBackoffMs(attempt);
          logger.warn('Shopify network error; retrying', {
            operationName,
            attempt: attempt + 1,
            delayMs,
            error: networkErr.message,
          });
          await sleepFn(delayMs);
          continue;
        }
        throw new ShopifyApiError('Unable to reach Shopify Admin API', {
          statusCode: 502,
          code: 'SHOPIFY_NETWORK_ERROR',
          details: networkErr.message,
        });
      }

      if (response.status === 401 || response.status === 403) {
        throw new ShopifyApiError('Shopify authentication or scope authorization failed', {
          statusCode: response.status,
          code: 'SHOPIFY_AUTH_ERROR',
        });
      }

      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
        const delayMs = computeBackoffMs(attempt, response.headers?.get?.('retry-after'));
        logger.warn('Shopify HTTP transient/throttle response; retrying', {
          operationName,
          status: response.status,
          attempt: attempt + 1,
          delayMs,
        });
        await sleepFn(delayMs);
        continue;
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new ShopifyApiError(`Invalid JSON response from Shopify (HTTP ${response.status})`, {
          statusCode: 502,
          code: 'SHOPIFY_INVALID_RESPONSE',
        });
      }

      if (!response.ok) {
        throw new ShopifyApiError(`Shopify HTTP ${response.status}`, {
          statusCode: response.status >= 500 ? 502 : response.status,
          code: 'SHOPIFY_HTTP_ERROR',
          details: payload?.errors ?? null,
        });
      }

      const graphErrors = payload?.errors;
      if (Array.isArray(graphErrors) && graphErrors.length > 0) {
        const isThrottled = graphErrors.some(
          (err) => err?.extensions?.code === 'THROTTLED' || /throttled/i.test(err?.message || '')
        );
        if (isThrottled && attempt < maxRetries) {
          const delayMs = computeBackoffMs(
            attempt,
            null,
            payload?.extensions?.cost?.throttleStatus
          );
          logger.warn('Shopify GraphQL THROTTLED; backing off', {
            operationName,
            attempt: attempt + 1,
            delayMs,
          });
          await sleepFn(delayMs);
          continue;
        }

        throw new ShopifyApiError(graphErrors[0]?.message || 'Shopify GraphQL query failed', {
          statusCode: 400,
          code: 'SHOPIFY_GRAPHQL_ERROR',
          details: graphErrors.map((e) => ({ message: e.message, code: e.extensions?.code })),
        });
      }

      return {
        data: payload.data,
        cost: payload?.extensions?.cost ?? null,
      };
    }

    throw new ShopifyApiError('Exceeded maximum Shopify API retry attempts', {
      statusCode: 503,
      code: 'SHOPIFY_RETRY_EXHAUSTED',
    });
  }

  return { graphql };
}
