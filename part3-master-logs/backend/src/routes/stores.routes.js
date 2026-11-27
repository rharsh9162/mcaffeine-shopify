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

function serializeStore(row) {
  return {
    id: row.id,
    storeName: row.store_name,
    shopDomain: row.shop_domain,
    installationStatus: row.installation_status,
    tokenReference: row.token_reference,
    hasToken: Boolean(row.encrypted_token),
    hasCustomWebhookSecret: Boolean(row.webhook_secret_encrypted),
    apiVersion: row.api_version,
    connectedAtUtc: row.connected_at,
    connectedAtIst: formatUtcToIst(row.connected_at),
    activityCount: row.activity_count !== undefined ? Number(row.activity_count) : undefined,
  };
}

export function createStoresRouter(pool, config) {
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
      const webhookSecretEnc = data.webhookSecret
        ? encryptSecret(data.webhookSecret, config.encryptionKey)
        : null;
      const tokenRef = encryptedToken ? 'enc:aes-256-gcm' : 'webhook-only';

      const result = await pool.query(
        `INSERT INTO stores (
          store_name, shop_domain, installation_status, encrypted_token,
          webhook_secret_encrypted, token_reference, api_version
        ) VALUES ($1, $2, 'connected', $3, $4, $5, $6)
        ON CONFLICT (shop_domain) DO UPDATE SET
          store_name = EXCLUDED.store_name,
          installation_status = 'connected',
          encrypted_token = COALESCE(EXCLUDED.encrypted_token, stores.encrypted_token),
          webhook_secret_encrypted = COALESCE(EXCLUDED.webhook_secret_encrypted, stores.webhook_secret_encrypted),
          token_reference = CASE
            WHEN EXCLUDED.encrypted_token IS NOT NULL THEN EXCLUDED.token_reference
            ELSE stores.token_reference
          END,
          api_version = EXCLUDED.api_version,
          updated_at = NOW()
        RETURNING *`,
        [
          data.storeName,
          data.shopDomain,
          encryptedToken,
          webhookSecretEnc,
          tokenRef,
          data.apiVersion,
        ]
      );

      return res.status(201).json({ store: serializeStore(result.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/', async (_req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT s.*, COUNT(a.id)::int AS activity_count
         FROM stores s
         LEFT JOIN activities a ON a.store_id = s.id
         GROUP BY s.id
         ORDER BY s.connected_at DESC`
      );
      res.json({ stores: result.rows.map(serializeStore) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/disconnect', async (req, res, next) => {
    try {
      const result = await pool.query(
        `UPDATE stores
         SET installation_status = 'disconnected', updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'STORE_NOT_FOUND', message: 'Store not found' });
      }
      return res.json({ store: serializeStore(result.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
