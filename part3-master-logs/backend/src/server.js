import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectMongo } from './db/mongo.js';
import { logger } from './utils/logger.js';

const { app, outboxWorker, config } = createApp();

async function bootstrap() {
  await connectMongo(config);
  outboxWorker.start();

  const server = app.listen(config.port, () => {
    logger.info('Part 3 Centralized Master Logs Backend started', {
      port: config.port,
      apiVersion: config.shopifyApiVersion,
      approvedWindowIst: `${config.approvedWindowStartIst}-${config.approvedWindowEndIst}`,
    });
  });

  const shutdown = async () => {
    outboxWorker.stop();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start Part 3 backend', { error: err.message });
  process.exit(1);
});
