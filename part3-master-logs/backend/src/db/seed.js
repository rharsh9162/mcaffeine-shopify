import mongoose from 'mongoose';
import { loadConfig } from '../config/env.js';
import { connectMongo } from './mongo.js';
import { StoreModel } from '../models/Store.js';
import { ActivityModel } from '../models/Activity.js';
import { logger } from '../utils/logger.js';

/**
 * Seeds representative multi-store audit events into MongoDB for demo & UI inspection.
 * Collections are auto-created on connect. Seeded events carry metadata.simulated = true.
 */
async function seed() {
  const config = loadConfig();
  await connectMongo(config);

  try {
    const s1 = await StoreModel.findOneAndUpdate(
      { shopDomain: 'mcaffeine-assignment-dev.myshopify.com' },
      {
        $setOnInsert: {
          storeName: 'mCaffeine India Dev',
          shopDomain: 'mcaffeine-assignment-dev.myshopify.com',
          installationStatus: 'connected',
          tokenReference: 'webhook-only',
          apiVersion: '2026-01',
        },
      },
      { upsert: true, new: true }
    );

    const s2 = await StoreModel.findOneAndUpdate(
      { shopDomain: 'mcaffeine-uae-sandbox.myshopify.com' },
      {
        $setOnInsert: {
          storeName: 'mCaffeine UAE Sandbox',
          shopDomain: 'mcaffeine-uae-sandbox.myshopify.com',
          installationStatus: 'connected',
          tokenReference: 'webhook-only',
          apiVersion: '2026-01',
        },
      },
      { upsert: true, new: true }
    );

    const existingCount = await ActivityModel.countDocuments({ 'metadata.simulated': true });
    if (existingCount > 0) {
      logger.info('Seed records already present; skipping duplicate seed');
      return;
    }

    const now = Date.now();
    const hoursAgo = (h) => new Date(now - h * 3600 * 1000);

    await ActivityModel.insertMany([
      {
        storeId: s1._id,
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
        outsideDeploymentWindow: false,
        eventTimestampUtc: hoursAgo(2),
        receivedAtUtc: hoursAgo(2),
        metadata: { simulated: true, enrichmentNote: 'Ordinary resource webhook without actor user ID' },
      },
      {
        storeId: s1._id,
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
        outsideDeploymentWindow: false,
        eventTimestampUtc: hoursAgo(4),
        receivedAtUtc: hoursAgo(4),
        metadata: { simulated: true, enrichmentNote: 'Enriched via Shopify GraphQL Event (attributeToApp)' },
      },
      {
        storeId: s1._id,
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
        outsideDeploymentWindow: true,
        eventTimestampUtc: new Date('2026-11-27T20:15:00.000Z'),
        receivedAtUtc: new Date('2026-11-27T20:15:02.000Z'),
        metadata: { simulated: true, enrichmentNote: 'Attributed via signed CI/CD deployment webhook' },
      },
      {
        storeId: s2._id,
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
        outsideDeploymentWindow: false,
        eventTimestampUtc: hoursAgo(6),
        receivedAtUtc: hoursAgo(6),
        metadata: { simulated: true, enrichmentNote: 'Shopify Event attributeToUser=true; individual staff name not exposed' },
      },
    ]);

    logger.info('Seeded 2 stores and 4 representative audit activities into MongoDB');
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err.message });
  process.exit(1);
});
