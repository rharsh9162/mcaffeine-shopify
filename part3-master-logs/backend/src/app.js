import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { loadConfig } from './config/env.js';
import { createMongoAuditStore } from './repositories/mongoAuditStore.js';
import { createActorEnricher } from './services/actorEnricher.js';
import { createSseHub } from './services/sseHub.js';
import { createOutboxWorker } from './services/outboxWorker.js';
import { createStoresRouter } from './routes/stores.routes.js';
import { createWebhooksRouter } from './routes/webhooks.routes.js';
import { createActivitiesRouter } from './routes/activities.routes.js';
import { createDeliveriesRouter } from './routes/deliveries.routes.js';
import { logger } from './utils/logger.js';

export function createApp(overrides = {}) {
  const config = loadConfig(overrides.config);
  const auditStore = overrides.auditStore || createMongoAuditStore();
  const sseHub = overrides.sseHub || createSseHub();
  const actorEnricher = overrides.actorEnricher || createActorEnricher(config);
  const outboxWorker =
    overrides.outboxWorker || createOutboxWorker(auditStore, { actorEnricher, config, sseHub });

  const app = express();
  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
    })
  );

  app.get('/health', async (_req, res) => {
    try {
      await auditStore.ping();
      res.json({
        status: 'ok',
        service: 'part3-master-logs-backend',
        database: 'mongodb-connected',
        sseClients: sseHub.clientCount(),
      });
    } catch (err) {
      res.status(503).json({
        status: 'degraded',
        service: 'part3-master-logs-backend',
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  // Raw body middleware for Shopify & CI webhook signature verification BEFORE express.json()
  app.use(
    '/api/webhooks',
    express.raw({ type: 'application/json', limit: '2mb' }),
    createWebhooksRouter(auditStore, config, outboxWorker)
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api/stores', createStoresRouter(auditStore, config));
  app.use('/api/activities', createActivitiesRouter(auditStore, sseHub));
  app.use('/api/deliveries', createDeliveriesRouter(auditStore, outboxWorker));

  app.use((req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` });
  });

  app.use((err, req, res, _next) => {
    const status = Number(err.statusCode) || 500;
    logger.error('Unhandled backend error', { path: req.originalUrl, status, error: err.message });
    res.status(status).json({ error: err.code || 'INTERNAL_SERVER_ERROR', message: err.message });
  });

  return { app, auditStore, outboxWorker, sseHub, config };
}
