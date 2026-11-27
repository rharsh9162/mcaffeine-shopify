import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  decryptSecret,
  verifySha256HexSignature,
  verifyShopifyHmacBase64,
} from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

const ciDeploySchema = z.object({
  shopDomain: z.string().trim().toLowerCase(),
  themeId: z.union([z.string(), z.number()]).optional(),
  themeName: z.string().trim().min(1),
  branch: z.string().trim().min(1).default('main'),
  commitSha: z.string().trim().min(4),
  author: z.string().trim().min(1).optional(),
  authorEmail: z.string().trim().optional(),
  deployedAt: z.string().optional(),
});

export function createWebhooksRouter(pool, config, outboxWorker) {
  const router = Router();

  router.post('/shopify', async (req, res, next) => {
    try {
      const shopDomain = (req.get('X-Shopify-Shop-Domain') || '').trim().toLowerCase();
      const topic = (req.get('X-Shopify-Topic') || '').trim().toLowerCase();
      const hmacHeader = req.get('X-Shopify-Hmac-Sha256');

      if (!shopDomain || !topic) {
        return res.status(400).json({
          error: 'MISSING_SHOPIFY_HEADERS',
          message: 'X-Shopify-Shop-Domain and X-Shopify-Topic headers are required',
        });
      }

      if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({
          error: 'RAW_BODY_REQUIRED',
          message: 'Raw JSON body is required for HMAC verification',
        });
      }

      const storeRes = await pool.query('SELECT * FROM stores WHERE shop_domain = $1', [shopDomain]);
      const store = storeRes.rows[0];
      if (!store) {
        return res.status(404).json({
          error: 'UNKNOWN_STORE',
          message: `Store ${shopDomain} is not connected to Master Logs`,
        });
      }

      if (store.installation_status !== 'connected') {
        return res.status(403).json({
          error: 'STORE_DISCONNECTED',
          message: `Store ${shopDomain} is currently ${store.installation_status}`,
        });
      }

      const secret = store.webhook_secret_encrypted
        ? decryptSecret(store.webhook_secret_encrypted, config.encryptionKey)
        : config.shopifyWebhookSecret;

      if (!verifyShopifyHmacBase64(req.body, hmacHeader, secret)) {
        logger.warn('Rejected Shopify webhook with invalid HMAC', { shopDomain, topic });
        return res.status(401).json({
          error: 'INVALID_WEBHOOK_SIGNATURE',
          message: 'HMAC verification failed',
        });
      }

      let payload;
      try {
        payload = JSON.parse(req.body.toString('utf8'));
      } catch {
        return res.status(400).json({ error: 'INVALID_JSON', message: 'Invalid JSON payload' });
      }

      const deliveryId =
        req.get('X-Shopify-Webhook-Id') ||
        createHash('sha256')
          .update(`${shopDomain}:${topic}:${payload.id || ''}:${payload.updated_at || ''}`)
          .digest('hex');

      const insertRes = await pool.query(
        `INSERT INTO webhook_deliveries (
          store_id, topic, source, delivery_id, payload, headers, max_retries
        ) VALUES ($1, $2, 'shopify_webhook', $3, $4::jsonb, $5::jsonb, $6)
        ON CONFLICT (store_id, delivery_id) DO NOTHING
        RETURNING id`,
        [
          store.id,
          topic,
          deliveryId,
          JSON.stringify(payload),
          JSON.stringify({
            topic,
            shopDomain,
            apiVersion: req.get('X-Shopify-Api-Version') || null,
          }),
          config.maxDeliveryRetries,
        ]
      );

      if (insertRes.rowCount === 0) {
        return res.status(200).json({ received: true, duplicate: true, deliveryId });
      }

      outboxWorker.triggerNow();
      return res.status(202).json({
        received: true,
        duplicate: false,
        deliveryId,
        queuedId: insertRes.rows[0].id,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/ci-deploy', async (req, res, next) => {
    try {
      const sigHeader = req.get('X-Deploy-Signature') || req.get('X-Hub-Signature-256');
      if (!Buffer.isBuffer(req.body) || !verifySha256HexSignature(req.body, sigHeader, config.ciDeploySecret)) {
        return res.status(401).json({
          error: 'INVALID_DEPLOY_SIGNATURE',
          message: 'CI/CD deployment signature verification failed',
        });
      }

      let rawJson;
      try {
        rawJson = JSON.parse(req.body.toString('utf8'));
      } catch {
        return res.status(400).json({ error: 'INVALID_JSON', message: 'Invalid JSON body' });
      }

      const parsed = ciDeploySchema.safeParse(rawJson);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        });
      }

      const data = parsed.data;
      const storeRes = await pool.query('SELECT * FROM stores WHERE shop_domain = $1', [data.shopDomain]);
      const store = storeRes.rows[0];
      if (!store) {
        return res.status(404).json({ error: 'UNKNOWN_STORE', message: 'Target store not connected' });
      }

      const deliveryId = `ci-${data.commitSha}-${Date.now()}`;
      const payload = {
        id: data.themeId || data.commitSha,
        name: data.themeName,
        branch: data.branch,
        commit_sha: data.commitSha,
        author: data.author,
        author_email: data.authorEmail,
        deployed_at: data.deployedAt || new Date().toISOString(),
      };

      const insertRes = await pool.query(
        `INSERT INTO webhook_deliveries (
          store_id, topic, source, delivery_id, payload, headers, max_retries
        ) VALUES ($1, 'ci/deploy', 'ci_cd_pipeline', $2, $3::jsonb, $4::jsonb, $5)
        ON CONFLICT (store_id, delivery_id) DO NOTHING
        RETURNING id`,
        [
          store.id,
          deliveryId,
          JSON.stringify(payload),
          JSON.stringify({ branch: data.branch, commitSha: data.commitSha }),
          config.maxDeliveryRetries,
        ]
      );

      outboxWorker.triggerNow();
      return res.status(202).json({
        received: true,
        deliveryId,
        queuedId: insertRes.rows[0]?.id ?? null,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
