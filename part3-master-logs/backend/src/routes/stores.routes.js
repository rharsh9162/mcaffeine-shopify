import { Router } from 'express';
import { z } from 'zod';
import { encryptSecret } from '../utils/crypto.js';
import { formatUtcToIst } from '../utils/time.js';

const connectStoreSchema = z.object({
  storeName: z.string().trim().min(1, 'storeName is required').max(120),
  shopDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/, 'shopDomain must be a valid *.myshopify.com domain'),
  accessToken: z.string().trim().min(1).optional(),
  webhookSecret: z.string().trim().min(1).optional(),
  apiVersion: z.string().trim().min(4).max(16).default('2026-01'),
});

function serializeStore(doc) {
  return {
    id: doc.id || String(doc._id),
    storeName: doc.storeName,
    shopDomain: doc.shopDomain,
    installationStatus: doc.installationStatus,
    tokenReference: doc.tokenReference,
    hasToken: Boolean(doc.encryptedToken),
    hasCustomWebhookSecret: Boolean(doc.webhookSecretEncrypted),
    apiVersion: doc.apiVersion,
    connectedAtUtc: doc.connectedAt,
    connectedAtIst: formatUtcToIst(doc.connectedAt),
    activityCount: doc.activityCount !== undefined ? Number(doc.activityCount) : undefined,
  };
}

export function createStoresRouter(auditStore, config) {
  const router = Router();

  router.post('/connect', async (req, res, next) => {
    try {
      const parsed = connectStoreSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        });
      }

      const data = parsed.data;
      if ((data.accessToken || data.webhookSecret) && !config.encryptionKey) {
        return res.status(500).json({
          error: 'ENCRYPTION_KEY_MISSING',
          message: 'Server ENCRYPTION_KEY must be configured to store encrypted credentials',
        });
      }

      const encryptedToken = data.accessToken
        ? encryptSecret(data.accessToken, config.encryptionKey)
        : null;
      const webhookSecretEncrypted = data.webhookSecret
        ? encryptSecret(data.webhookSecret, config.encryptionKey)
        : null;

      const store = await auditStore.upsertStore({
        storeName: data.storeName,
        shopDomain: data.shopDomain,
        encryptedToken,
        webhookSecretEncrypted,
        apiVersion: data.apiVersion,
      });

      return res.status(201).json({ store: serializeStore(store) });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/', async (_req, res, next) => {
    try {
      const stores = await auditStore.listStores();
      res.json({ stores: stores.map(serializeStore) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/disconnect', async (req, res, next) => {
    try {
      const updated = await auditStore.disconnectStore(req.params.id);
      if (!updated) {
        return res.status(404).json({ error: 'STORE_NOT_FOUND', message: 'Store not found' });
      }
      return res.json({ store: serializeStore(updated) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
