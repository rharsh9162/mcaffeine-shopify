import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../src/app.js';
import { extractComparableSnapshot, computeSnapshotDiff } from '../src/services/snapshotDiff.js';
import { normalizeEvent } from '../src/services/eventNormalizer.js';
import { createActorEnricher } from '../src/services/actorEnricher.js';
import { encryptSecret, decryptSecret, verifyShopifyHmacBase64 } from '../src/utils/crypto.js';
import { formatUtcToIst, isOutsideApprovedWindowIst } from '../src/utils/time.js';
import { escapeCsvCell, buildActivitiesCsv } from '../src/utils/csv.js';

test('AES-256-GCM encrypt/decrypt and Shopify HMAC verification', () => {
  const encKey = '0123456789abcdef0123456789abcdef';
  const cipher = encryptSecret('shpat_live_secret_token', encKey);
  assert.notEqual(cipher, 'shpat_live_secret_token');
  assert.equal(decryptSecret(cipher, encKey), 'shpat_live_secret_token');

  const body = Buffer.from('{"id":1,"title":"Coffee Scrub"}', 'utf8');
  const sig = crypto.createHmac('sha256', 'whsec_test').update(body).digest('base64');
  assert.equal(verifyShopifyHmacBase64(body, sig, 'whsec_test'), true);
  assert.equal(verifyShopifyHmacBase64(body, 'bad', 'whsec_test'), false);
});

test('UTC to IST formatting and outside deployment window check', () => {
  // 2026-11-27T20:15:00Z = 2026-11-28 01:45:00 AM IST (outside 09:00 - 21:00 IST)
  const lateUtc = '2026-11-27T20:15:00.000Z';
  const istLabel = formatUtcToIst(lateUtc);
  assert.ok(istLabel.endsWith('IST'));
  assert.equal(isOutsideApprovedWindowIst(lateUtc, '09:00', '21:00'), true);

  // 2026-11-27T07:00:00Z = 12:30 PM IST (inside 09:00 - 21:00 IST)
  const noonUtc = '2026-11-27T07:00:00.000Z';
  assert.equal(isOutsideApprovedWindowIst(noonUtc, '09:00', '21:00'), false);
});

test('Snapshot diff detects baseline, real field changes, and deletion without fabricating data', () => {
  const snap1 = extractComparableSnapshot('product', {
    title: 'Coffee Scrub',
    status: 'draft',
    vendor: 'mCaffeine',
    variants: [{ id: 1, title: '100g', price: '499.00', inventory_quantity: 20 }],
  });

  const baseline = computeSnapshotDiff('created', null, snap1);
  assert.equal(baseline.diffStatus, 'first_seen_baseline');
  assert.equal(baseline.previousValues, null);

  const snap2 = extractComparableSnapshot('product', {
    title: 'Coffee Scrub',
    status: 'active',
    vendor: 'mCaffeine',
    variants: [{ id: 1, title: '100g', price: '449.00', inventory_quantity: 20 }],
  });

  const updateDiff = computeSnapshotDiff('updated', snap1, snap2);
  assert.equal(updateDiff.diffStatus, 'available');
  assert.deepEqual(updateDiff.changedFields, ['status', 'variants']);
  assert.equal(updateDiff.previousValues.status, 'draft');
  assert.equal(updateDiff.updatedValues.status, 'active');

  const deleteDiff = computeSnapshotDiff('deleted', snap2, null);
  assert.equal(deleteDiff.diffStatus, 'available');
  assert.equal(deleteDiff.updatedValues, null);
});

test('Event normalizer maps Shopify topics and CI deploy events consistently', () => {
  const prodEvt = normalizeEvent({
    topic: 'products/update',
    source: 'shopify_webhook',
    deliveryId: 'd-1',
    payload: { id: 42, title: 'Espresso Gel', updated_at: '2026-11-27T10:00:00Z' },
  });
  assert.equal(prodEvt.category, 'products');
  assert.equal(prodEvt.action, 'updated');
  assert.equal(prodEvt.resourceId, '42');

  const ciEvt = normalizeEvent({
    topic: 'ci/deploy',
    source: 'ci_cd_pipeline',
    deliveryId: 'ci-1',
    payload: { name: 'Dawn Prod', branch: 'main', commit_sha: 'a178848123' },
  });
  assert.equal(ciEvt.category, 'themes');
  assert.equal(ciEvt.action, 'deployed');
  assert.match(ciEvt.description, /branch main \(a178848\)/);
});

test('Actor enricher never guesses store owner and marks missing attribution explicitly', async () => {
  const enricher = createActorEnricher({ enableEventEnrichment: false });
  const unknownActor = await enricher.resolveActor({
    store: { shop_domain: 'demo.myshopify.com' },
    normalizedEvent: { source: 'shopify_webhook', resourceType: 'product', eventTimestampUtc: new Date().toISOString() },
    payload: { id: 1, title: 'Test' },
  });
  assert.equal(unknownActor.actorType, 'unknown');
  assert.equal(unknownActor.actorName, 'Unknown / not supplied by event source');
  assert.equal(unknownActor.attributionComplete, false);

  const ciActor = await enricher.resolveActor({
    store: { shop_domain: 'demo.myshopify.com' },
    normalizedEvent: { source: 'ci_cd_pipeline' },
    payload: { author: 'Harsh Raj', author_email: 'dev@example.com' },
  });
  assert.equal(ciActor.actorType, 'deployment_system');
  assert.equal(ciActor.actorName, 'Harsh Raj');
  assert.equal(ciActor.attributionComplete, true);
});

test('CSV export escapes quotes and neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  const csv = buildActivitiesCsv([
    {
      id: '1',
      storeName: 'mCaffeine',
      shopDomain: 'demo.myshopify.com',
      category: 'products',
      action: 'updated',
      resourceType: 'product',
      resourceId: '10',
      resourceName: 'Coffee "Scrub"',
      description: 'Updated price',
      actorName: 'Unknown / not supplied by event source',
      actorType: 'unknown',
      attributionComplete: false,
      source: 'shopify_webhook',
      changedFields: ['price'],
      diffStatus: 'available',
      outsideDeploymentWindow: false,
      eventTimestampIst: '28 Nov 2026, 12:15:00 am IST',
      eventTimestampUtc: '2026-11-27T18:45:00.000Z',
      receivedAtUtc: '2026-11-27T18:45:01.000Z',
    },
  ]);
  assert.match(csv, /"Coffee ""Scrub"""/);
});

test('Webhook endpoint enforces HMAC and idempotency against mock PostgreSQL pool', async () => {
  const insertedDeliveries = new Set();
  const mockStore = {
    id: 'store-uuid-1',
    store_name: 'mCaffeine Dev',
    shop_domain: 'demo.myshopify.com',
    installation_status: 'connected',
    webhook_secret_encrypted: null,
  };

  const mockPool = {
    async query(sql, params) {
      if (sql.includes('SELECT 1')) return { rows: [{ '?column?': 1 }], rowCount: 1 };
      if (sql.includes('FROM stores WHERE shop_domain')) {
        return params[0] === 'demo.myshopify.com' ? { rows: [mockStore], rowCount: 1 } : { rows: [], rowCount: 0 };
      }
      if (sql.includes('INSERT INTO webhook_deliveries')) {
        const key = `${params[0]}:${params[2]}`;
        if (insertedDeliveries.has(key)) return { rows: [], rowCount: 0 };
        insertedDeliveries.add(key);
        return { rows: [{ id: 'deliv-uuid-1' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  let triggered = 0;
  const { app } = createApp({
    pool: mockPool,
    config: { shopifyWebhookSecret: 'sec_123', corsOrigin: '*' },
    outboxWorker: { triggerNow: () => { triggered += 1; }, start() {}, stop() {} },
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const rawBody = JSON.stringify({ id: 55, title: 'Coffee Oil', updated_at: '2026-11-27T18:00:00Z' });
  const hmac = crypto.createHmac('sha256', 'sec_123').update(rawBody).digest('base64');

  try {
    const bad = await fetch(`${baseUrl}/api/webhooks/shopify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': 'demo.myshopify.com',
        'X-Shopify-Topic': 'products/update',
        'X-Shopify-Hmac-Sha256': 'wrong',
      },
      body: rawBody,
    });
    assert.equal(bad.status, 401);

    const first = await fetch(`${baseUrl}/api/webhooks/shopify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': 'demo.myshopify.com',
        'X-Shopify-Topic': 'products/update',
        'X-Shopify-Webhook-Id': 'wh-abc',
        'X-Shopify-Hmac-Sha256': hmac,
      },
      body: rawBody,
    });
    assert.equal(first.status, 202);
    assert.equal(triggered, 1);

    const dup = await fetch(`${baseUrl}/api/webhooks/shopify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Shop-Domain': 'demo.myshopify.com',
        'X-Shopify-Topic': 'products/update',
        'X-Shopify-Webhook-Id': 'wh-abc',
        'X-Shopify-Hmac-Sha256': hmac,
      },
      body: rawBody,
    });
    assert.equal(dup.status, 200);
    const dupJson = await dup.json();
    assert.equal(dupJson.duplicate, true);
    assert.equal(triggered, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
