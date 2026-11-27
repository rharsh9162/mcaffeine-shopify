import crypto from 'node:crypto';
import { logger } from '../utils/logger.js';

/**
 * Verifies Shopify's X-Shopify-Hmac-Sha256 header against the exact raw request Buffer.
 * Must be paired with express.raw({ type: 'application/json' }) before express.json().
 */
export function createWebhookHmacMiddleware(config) {
  return function verifyWebhookHmac(req, res, next) {
    if (!config.webhookSecret) {
      logger.error('Webhook verification failed: SHOPIFY_WEBHOOK_SECRET is not configured');
      return res.status(500).json({
        error: 'WEBHOOK_SECRET_NOT_CONFIGURED',
        message: 'Server webhook secret is not configured',
      });
    }

    const hmacHeader = req.get('X-Shopify-Hmac-Sha256');
    if (!hmacHeader || !Buffer.isBuffer(req.body)) {
      return res.status(401).json({
        error: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Missing HMAC signature or raw request body',
      });
    }

    const computedDigest = crypto
      .createHmac('sha256', config.webhookSecret)
      .update(req.body)
      .digest('base64');

    const headerBuf = Buffer.from(hmacHeader, 'utf8');
    const computedBuf = Buffer.from(computedDigest, 'utf8');

    if (
      headerBuf.length !== computedBuf.length ||
      !crypto.timingSafeEqual(headerBuf, computedBuf)
    ) {
      logger.warn('Rejected webhook with invalid HMAC signature', {
        topic: req.get('X-Shopify-Topic') || 'unknown',
        shopDomain: req.get('X-Shopify-Shop-Domain') || 'unknown',
      });
      return res.status(401).json({
        error: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Webhook HMAC verification failed',
      });
    }

    try {
      req.parsedWebhookBody = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).json({
        error: 'INVALID_WEBHOOK_JSON',
        message: 'Webhook body is not valid JSON',
      });
    }

    return next();
  };
}
