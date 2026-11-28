import express from 'express';
import helmet from 'helmet';
import { hasShopifyAuth, loadConfig } from './config/env.js';
import { createShopifyClient } from './services/shopifyClient.js';
import { createProductService } from './services/productService.js';
import { createWebhookStore } from './services/webhookStore.js';
import { createWebhookHmacMiddleware } from './middleware/verifyWebhookHmac.js';
import { createProductsRouter } from './routes/products.routes.js';
import { createWebhooksRouter } from './routes/webhooks.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp(overrides = {}) {
  const config = loadConfig(overrides.config);
  const shopifyClient =
    overrides.shopifyClient || createShopifyClient(config, overrides.clientOptions);
  const productService =
    overrides.productService || createProductService(shopifyClient, config);
  const webhookStore =
    overrides.webhookStore || createWebhookStore(config.webhookStorePath);
  const verifyWebhookHmac = createWebhookHmacMiddleware(config);

  const app = express();
  app.use(helmet());

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'part2-product-api',
      apiVersion: config.apiVersion,
      shopConfigured: Boolean(config.shopDomain && hasShopifyAuth(config)),
    });
  });

  // Mount raw body parser strictly for Shopify webhooks BEFORE express.json()
  app.use(
    '/api/webhooks',
    express.raw({ type: 'application/json', limit: '1mb' }),
    createWebhooksRouter({ verifyWebhookHmac, webhookStore })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api/products', createProductsRouter(productService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
