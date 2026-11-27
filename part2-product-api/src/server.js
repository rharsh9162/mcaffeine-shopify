import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { logger } from './utils/logger.js';

const config = loadConfig();
const app = createApp({ config });

app.listen(config.port, () => {
  logger.info('Part 2 Shopify Product Management API started', {
    port: config.port,
    apiVersion: config.apiVersion,
    shopDomain: config.shopDomain || '(not set)',
  });
});
