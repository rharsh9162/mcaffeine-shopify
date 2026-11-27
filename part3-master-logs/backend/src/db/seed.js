import { loadConfig } from '../config/env.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';
import { logger } from '../utils/logger.js';

/**
 * Seeds representative multi-store audit events for demo & UI inspection.
 * All seeded activities carry metadata.simulated = true to keep prototype
 * simulation clearly separated from live Shopify webhook deliveries.
 */
async function seed() {
  const config = loadConfig();
  const pool = createPool(config);

  try {
    await runMigrations(pool);

    const store1Res = await pool.query(
      `INSERT INTO stores (store_name, shop_domain, installation_status, token_reference, api_version)
       VALUES ('mCaffeine India Dev', 'mcaffeine-assignment-dev.myshopify.com', 'connected', 'webhook-only', '2026-01')
       ON CONFLICT (shop_domain) DO UPDATE SET store_name = EXCLUDED.store_name
       RETURNING id`
    );
    const store2Res = await pool.query(
      `INSERT INTO stores (store_name, shop_domain, installation_status, token_reference, api_version)
       VALUES ('mCaffeine UAE Sandbox', 'mcaffeine-uae-sandbox.myshopify.com', 'connected', 'webhook-only', '2026-01')
       ON CONFLICT (shop_domain) DO UPDATE SET store_name = EXCLUDED.store_name
       RETURNING id`
    );

    const s1 = store1Res.rows[0].id;
    const s2 = store2Res.rows[0].id;

    const existing = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM activities WHERE metadata->>'simulated' = 'true'`
    );
    if (existing.rows[0].cnt > 0) {
      logger.info('Seed records already present; skipping duplicate seed');
      await pool.end();
      return;
    }

    const now = Date.now();
    const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

    const sampleEvents = [
      {
        storeId: s1,
        sourceEventId: 'seed-evt-101',
        category: 'products',
        resourceType: 'product',
        resourceId: '9001001',
        resourceName: 'Naked & Raw Coffee Body Scrub',
        action: 'updated',
        description: 'product "Naked & Raw Coffee Body Scrub" updated (price & status)',
        actorId: null,
        actorName: 'Unknown / not supplied by event source',
        actorType: 'unknown',
        attributionComplete: false,
        source: 'shopify_webhook',
        changedFields: ['status', 'variants'],
        previousValues: {
          status: 'draft',
          variants: [{ id: 1, title: '100g', price: '499.00', inventory_quantity: 40 }],
        },
        updatedValues: {
          status: 'active',
          variants: [{ id: 1, title: '100g', price: '449.00', inventory_quantity: 40 }],
        },
        diffStatus: 'available',
        outsideWindow: false,
        eventTs: hoursAgo(2),
      },
      {
        storeId: s1,
        sourceEventId: 'seed-evt-102',
        category: 'collections',
        resourceType: 'collection',
        resourceId: '4002001',
        resourceName: 'Coffee Skincare Bestsellers',
        action: 'created',
        description: 'collection "Coffee Skincare Bestsellers" created',
        actorId: 'gid://shopify/Event/8801',
        actorName: 'mCaffeine Merchandising App',
        actorType: 'app',
        attributionComplete: true,
        source: 'shopify_admin_event',
        changedFields: [],
        previousValues: null,
        updatedValues: { title: 'Coffee Skincare Bestsellers', handle: 'coffee-bestsellers' },
        diffStatus: 'first_seen_baseline',
        outsideWindow: false,
        eventTs: hoursAgo(4),
      },
      {
        storeId: s1,
        sourceEventId: 'seed-evt-103',
        category: 'themes',
        resourceType: 'theme',
        resourceId: '140500991',
        resourceName: 'Dawn — mCaffeine Production',
        action: 'deployed',
        description: 'Deployed theme "Dawn — mCaffeine Production" from branch main (a178848)',
        actorId: 'dev@mcaffeine-demo.local',
        actorName: 'Harsh Raj',
        actorType: 'deployment_system',
        attributionComplete: true,
        source: 'ci_cd_pipeline',
        changedFields: ['commit_sha', 'branch'],
        previousValues: { commit_sha: '991c2a0', branch: 'main' },
        updatedValues: { commit_sha: 'a178848', branch: 'main' },
        diffStatus: 'available',
        outsideWindow: true,
        eventTs: '2026-11-27T20:15:00.000Z', // 01:45 AM IST (outside 09:00-21:00 IST window)
      },
      {
        storeId: s2,
        sourceEventId: 'seed-evt-201',
        category: 'discounts',
        resourceType: 'discount',
        resourceId: '7701201',
        resourceName: 'BREW20',
        action: 'created',
        description: 'discount "BREW20" created',
        actorId: null,
        actorName: 'Shopify Admin Staff (exact user not exposed by API)',
        actorType: 'human_staff',
        attributionComplete: false,
        source: 'shopify_admin_event',
        changedFields: [],
        previousValues: null,
        updatedValues: { title: 'BREW20', status: 'ACTIVE', summary: '20% off Coffee Kits' },
        diffStatus: 'first_seen_baseline',
        outsideWindow: false,
        eventTs: hoursAgo(6),
      },
    ];

    for (const ev of sampleEvents) {
      await pool.query(
        `INSERT INTO activities (
          store_id, source_event_id, category, resource_type, resource_id, resource_name,
          action, description, actor_id, actor_name, actor_type, attribution_complete,
          source, changed_fields, previous_values, updated_values, diff_status,
          outside_deployment_window, event_timestamp_utc, received_at_utc, metadata
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14::jsonb, $15::jsonb, $16::jsonb, $17,
          $18, $19::timestamptz, $19::timestamptz, $20::jsonb
        )`,
        [
          ev.storeId,
          ev.sourceEventId,
          ev.category,
          ev.resourceType,
          ev.resourceId,
          ev.resourceName,
          ev.action,
          ev.description,
          ev.actorId,
          ev.actorName,
          ev.actorType,
          ev.attributionComplete,
          ev.source,
          JSON.stringify(ev.changedFields),
          ev.previousValues ? JSON.stringify(ev.previousValues) : null,
          ev.updatedValues ? JSON.stringify(ev.updatedValues) : null,
          ev.diffStatus,
          ev.outsideWindow,
          ev.eventTs,
          JSON.stringify({ simulated: true }),
        ]
      );
    }

    logger.info('Seeded 2 stores and 4 representative audit activities');
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err.message });
  process.exit(1);
});
