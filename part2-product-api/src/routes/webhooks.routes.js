import { createHash } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

const productUpdatePayloadSchema = z.object({
  id: z.union([z.number(), z.string()]),
  admin_graphql_api_id: z.string().optional(),
  title: z.string().min(1),
  vendor: z.string().nullable().optional(),
  product_type: z.string().nullable().optional(),
  status: z.string().optional(),
  updated_at: z.string().optional(),
  variants: z.array(z.any()).optional(),
});

export function createWebhooksRouter({ verifyWebhookHmac, webhookStore }) {
  const router = Router();

  router.post('/products-update', verifyWebhookHmac, async (req, res, next) => {
    try {
      const parsed = productUpdatePayloadSchema.safeParse(req.parsedWebhookBody);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'INVALID_WEBHOOK_PAYLOAD',
          message: 'Webhook payload failed schema validation',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        });
      }

      const payload = parsed.data;
      const headerWebhookId = req.get('X-Shopify-Webhook-Id');
      const deliveryId =
        headerWebhookId ||
        createHash('sha256')
          .update(`${req.get('X-Shopify-Shop-Domain') || ''}:${payload.id}:${payload.updated_at || ''}`)
          .digest('hex');

      const record = {
        deliveryId,
        topic: req.get('X-Shopify-Topic') || 'products/update',
        shopDomain: req.get('X-Shopify-Shop-Domain') || 'unknown',
        apiVersion: req.get('X-Shopify-Api-Version') || null,
        receivedAt: new Date().toISOString(),
        product: {
          id: payload.id,
          gid: payload.admin_graphql_api_id || `gid://shopify/Product/${payload.id}`,
          title: payload.title,
          vendor: payload.vendor ?? null,
          productType: payload.product_type ?? null,
          status: payload.status ?? null,
          updatedAt: payload.updated_at ?? null,
          variantCount: Array.isArray(payload.variants) ? payload.variants.length : 0,
        },
      };

      const { duplicate } = await webhookStore.recordIfNew(deliveryId, record);

      if (duplicate) {
        logger.info('Duplicate products/update webhook ignored', {
          deliveryId,
          productId: payload.id,
          shopDomain: record.shopDomain,
        });
        return res.status(200).json({
          received: true,
          duplicate: true,
          deliveryId,
        });
      }

      logger.info('Processed products/update webhook', {
        deliveryId,
        productId: payload.id,
        title: payload.title,
        shopDomain: record.shopDomain,
      });

      return res.status(200).json({
        received: true,
        duplicate: false,
        deliveryId,
        event: record,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Inspection endpoint to verify recorded webhook events during testing
  router.get('/events', async (req, res, next) => {
    try {
      const limit = Math.min(Number(req.query.limit) || 25, 100);
      const events = await webhookStore.listEvents(limit);
      res.json({ count: events.length, events });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
