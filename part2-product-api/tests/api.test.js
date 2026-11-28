import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { createShopifyClient } from '../src/services/shopifyClient.js';

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function signWebhook(bodyString, secret) {
  return crypto.createHmac('sha256', secret).update(bodyString, 'utf8').digest('base64');
}

test('GET /api/products passes cursor pagination & status filter to GraphQL', async () => {
  const recordedCalls = [];
  const fakeClient = {
    async graphql(query, variables, meta) {
      recordedCalls.push({ query, variables, meta });
      return {
        data: {
          products: {
            edges: [
              {
                cursor: 'cur_1',
                node: {
                  id: 'gid://shopify/Product/101',
                  title: 'Coffee Face Wash',
                  handle: 'coffee-face-wash',
                  description: 'Gentle cleanser',
                  descriptionHtml: '<p>Gentle cleanser</p>',
                  status: 'ACTIVE',
                  vendor: 'mCaffeine',
                  productType: 'Skincare',
                  tags: ['coffee'],
                  createdAt: '2026-11-27T00:00:00Z',
                  updatedAt: '2026-11-27T01:00:00Z',
                  variants: {
                    nodes: [
                      {
                        id: 'gid://shopify/ProductVariant/201',
                        title: '100ml',
                        sku: 'MCF-100',
                        price: '349.00',
                        compareAtPrice: '399.00',
                        inventoryQuantity: 25,
                        inventoryItem: { id: 'gid://shopify/InventoryItem/301', tracked: true },
                      },
                    ],
                  },
                },
              },
            ],
            pageInfo: {
              hasNextPage: true,
              hasPreviousPage: false,
              startCursor: 'cur_1',
              endCursor: 'cur_1',
            },
          },
        },
        cost: { requestedQueryCost: 12 },
      };
    },
  };

  const app = createApp({
    config: { shopDomain: 'demo.myshopify.com', accessToken: 'shpat_test', webhookSecret: 'sec' },
    shopifyClient: fakeClient,
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/products?limit=5&after=prev_cur&status=active`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.products.length, 1);
    assert.equal(body.products[0].title, 'Coffee Face Wash');
    assert.equal(body.pageInfo.hasNextPage, true);
    assert.equal(recordedCalls[0].variables.first, 5);
    assert.equal(recordedCalls[0].variables.after, 'prev_cur');
    assert.equal(recordedCalls[0].variables.query, 'status:active');
  });
});

test('POST /api/products validates payload and rejects missing title', async () => {
  const app = createApp({
    config: { shopDomain: 'demo.myshopify.com', accessToken: 'shpat_test', webhookSecret: 'sec' },
    shopifyClient: { async graphql() { return { data: {} }; } },
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vendor: 'mCaffeine' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'VALIDATION_ERROR');
  });
});

test('POST /api/products creates product, updates variant price, and sets inventory via InventoryItem + Location', async () => {
  const operations = [];
  const fakeClient = {
    async graphql(_query, variables, { operationName }) {
      operations.push({ operationName, variables });
      if (operationName === 'CreateProduct') {
        return {
          data: {
            productCreate: {
              product: {
                id: 'gid://shopify/Product/555',
                title: 'Espresso Scrub',
                variants: {
                  nodes: [
                    {
                      id: 'gid://shopify/ProductVariant/666',
                      inventoryItem: { id: 'gid://shopify/InventoryItem/777' },
                    },
                  ],
                },
              },
              userErrors: [],
            },
          },
        };
      }
      if (operationName === 'ProductVariantsBulkUpdate') {
        return { data: { productVariantsBulkUpdate: { productVariants: [], userErrors: [] } } };
      }
      if (operationName === 'GetLocations') {
        return {
          data: {
            locations: {
              nodes: [{ id: 'gid://shopify/Location/999', name: 'Main Warehouse', isActive: true, fulfillsOnlineOrders: true }],
            },
          },
        };
      }
      if (operationName === 'SetInventoryQuantities') {
        return {
          data: {
            inventorySetQuantities: {
              inventoryAdjustmentGroup: {
                reason: 'correction',
                changes: [{ name: 'available', delta: 40, quantityAfterChange: 40 }],
              },
              userErrors: [],
            },
          },
        };
      }
      if (operationName === 'GetProductById') {
        return {
          data: {
            product: {
              id: 'gid://shopify/Product/555',
              title: 'Espresso Scrub',
              status: 'ACTIVE',
              variants: {
                nodes: [
                  {
                    id: 'gid://shopify/ProductVariant/666',
                    price: '449.00',
                    inventoryQuantity: 40,
                    inventoryItem: { id: 'gid://shopify/InventoryItem/777', tracked: true },
                  },
                ],
              },
            },
          },
        };
      }
      throw new Error(`Unexpected operation ${operationName}`);
    },
  };

  const app = createApp({
    config: { shopDomain: 'demo.myshopify.com', accessToken: 'shpat_test', webhookSecret: 'sec' },
    shopifyClient: fakeClient,
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Espresso Scrub',
        status: 'ACTIVE',
        price: '449.00',
        sku: 'MCF-SCRUB',
        inventoryQuantity: 40,
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.product.id, 'gid://shopify/Product/555');
    assert.deepEqual(
      operations.map((o) => o.operationName),
      ['CreateProduct', 'ProductVariantsBulkUpdate', 'GetLocations', 'SetInventoryQuantities', 'GetProductById']
    );
    const setOp = operations.find((o) => o.operationName === 'SetInventoryQuantities');
    assert.equal(setOp.variables.input.quantities[0].locationId, 'gid://shopify/Location/999');
    assert.equal(setOp.variables.input.quantities[0].quantity, 40);
  });
});

test('PUT /api/products/:id updates status, variant price, and adjusts inventory with location context', async () => {
  const operations = [];
  const fakeClient = {
    async graphql(_query, variables, { operationName }) {
      operations.push({ operationName, variables });
      if (operationName === 'GetProductById') {
        return {
          data: {
            product: {
              id: 'gid://shopify/Product/101',
              title: 'Coffee Face Wash',
              status: 'ACTIVE',
              variants: {
                nodes: [
                  {
                    id: 'gid://shopify/ProductVariant/201',
                    price: '349.00',
                    inventoryQuantity: 25,
                    inventoryItem: { id: 'gid://shopify/InventoryItem/301', tracked: true },
                  },
                ],
              },
            },
          },
        };
      }
      if (operationName === 'UpdateProduct') {
        return { data: { productUpdate: { product: { id: 'gid://shopify/Product/101' }, userErrors: [] } } };
      }
      if (operationName === 'ProductVariantsBulkUpdate') {
        return { data: { productVariantsBulkUpdate: { productVariants: [], userErrors: [] } } };
      }
      if (operationName === 'AdjustInventoryQuantities') {
        return {
          data: {
            inventoryAdjustQuantities: {
              inventoryAdjustmentGroup: {
                reason: 'restock',
                changes: [{ name: 'available', delta: 10, quantityAfterChange: 35 }],
              },
              userErrors: [],
            },
          },
        };
      }
      throw new Error(`Unexpected operation ${operationName}`);
    },
  };

  const app = createApp({
    config: { shopDomain: 'demo.myshopify.com', accessToken: 'shpat_test', webhookSecret: 'sec' },
    shopifyClient: fakeClient,
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/products/101`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'ACTIVE',
        price: '329.00',
        inventoryDelta: 10,
        inventoryReason: 'restock',
        locationId: '888',
      }),
    });
    assert.equal(res.status, 200);
    const adjOp = operations.find((o) => o.operationName === 'AdjustInventoryQuantities');
    assert.equal(adjOp.variables.input.changes[0].delta, 10);
    assert.equal(adjOp.variables.input.changes[0].inventoryItemId, 'gid://shopify/InventoryItem/301');
    assert.equal(adjOp.variables.input.changes[0].locationId, 'gid://shopify/Location/888');
  });
});

test('shopifyClient retries HTTP 429 and GraphQL THROTTLED errors with backoff', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    if (calls === 1) {
      return { status: 429, headers: { get: () => '0.01' }, ok: false };
    }
    if (calls === 2) {
      return {
        status: 200,
        ok: true,
        async json() {
          return {
            errors: [{ message: 'Throttled', extensions: { code: 'THROTTLED' } }],
            extensions: { cost: { throttleStatus: { currentlyAvailable: 10, restoreRate: 50 } } },
          };
        },
      };
    }
    return {
      status: 200,
      ok: true,
      async json() {
        return { data: { shop: { name: 'Dev Store' } } };
      },
    };
  };

  const client = createShopifyClient(
    { shopDomain: 'demo.myshopify.com', accessToken: 'shpat_test', apiVersion: '2026-01', maxRetries: 3 },
    { fetchFn: fakeFetch, sleepFn: async () => {} }
  );

  const result = await client.graphql('query { shop { name } }');
  assert.equal(calls, 3);
  assert.equal(result.data.shop.name, 'Dev Store');
});

test('shopifyClient exchanges and caches Client Credentials Grant tokens when static token is absent', async () => {
  const urls = [];
  const fakeFetch = async (url) => {
    urls.push(url);
    if (url.endsWith('/admin/oauth/access_token')) {
      return {
        status: 200,
        ok: true,
        async json() {
          return { access_token: 'lda_cached_token', expires_in: 86400 };
        },
      };
    }
    return {
      status: 200,
      ok: true,
      async json() {
        return { data: { shop: { name: 'mCaffeine Dev' } } };
      },
    };
  };

  const client = createShopifyClient(
    {
      shopDomain: 'demo.myshopify.com',
      clientId: 'cid_123',
      clientSecret: 'csec_456',
      apiVersion: '2026-01',
    },
    { fetchFn: fakeFetch, sleepFn: async () => {} }
  );

  await client.graphql('query { shop { name } }');
  await client.graphql('query { shop { name } }');
  assert.deepEqual(urls, [
    'https://demo.myshopify.com/admin/oauth/access_token',
    'https://demo.myshopify.com/admin/api/2026-01/graphql.json',
    'https://demo.myshopify.com/admin/api/2026-01/graphql.json',
  ]);
});

test('POST /api/webhooks/products-update enforces raw-body HMAC and idempotent duplicate protection', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mcf-webhooks-'));
  const storePath = path.join(tempDir, 'events.json');
  const secret = 'super-secret-webhook-key';

  const app = createApp({
    config: {
      shopDomain: 'demo.myshopify.com',
      accessToken: 'shpat_test',
      webhookSecret: secret,
      webhookStorePath: storePath,
    },
    shopifyClient: { async graphql() { return { data: {} }; } },
  });

  const payload = JSON.stringify({
    id: 9001,
    title: 'Naked & Raw Coffee Body Scrub',
    vendor: 'mCaffeine',
    status: 'active',
    updated_at: '2026-11-28T00:00:00Z',
    variants: [{ id: 1, price: '449.00' }],
  });

  try {
    await withServer(app, async (baseUrl) => {
      // 1. Reject invalid HMAC
      const badRes = await fetch(`${baseUrl}/api/webhooks/products-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Hmac-Sha256': 'invalid-hmac',
          'X-Shopify-Webhook-Id': 'deliv-1',
        },
        body: payload,
      });
      assert.equal(badRes.status, 401);

      // 2. Accept valid HMAC first delivery
      const validSig = signWebhook(payload, secret);
      const okRes = await fetch(`${baseUrl}/api/webhooks/products-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Hmac-Sha256': validSig,
          'X-Shopify-Webhook-Id': 'deliv-1',
          'X-Shopify-Topic': 'products/update',
          'X-Shopify-Shop-Domain': 'demo.myshopify.com',
        },
        body: payload,
      });
      assert.equal(okRes.status, 200);
      const okBody = await okRes.json();
      assert.equal(okBody.duplicate, false);

      // 3. Deduplicate repeated delivery with same X-Shopify-Webhook-Id
      const dupRes = await fetch(`${baseUrl}/api/webhooks/products-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Hmac-Sha256': validSig,
          'X-Shopify-Webhook-Id': 'deliv-1',
          'X-Shopify-Topic': 'products/update',
          'X-Shopify-Shop-Domain': 'demo.myshopify.com',
        },
        body: payload,
      });
      assert.equal(dupRes.status, 200);
      const dupBody = await dupRes.json();
      assert.equal(dupBody.duplicate, true);

      // 4. Confirm only 1 record stored
      const eventsRes = await fetch(`${baseUrl}/api/webhooks/events`);
      const eventsBody = await eventsRes.json();
      assert.equal(eventsBody.count, 1);
    });
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
