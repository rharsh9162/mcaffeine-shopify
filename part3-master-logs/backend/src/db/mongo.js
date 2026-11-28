import dns from 'node:dns';
import mongoose from 'mongoose';
import { StoreModel } from '../models/Store.js';
import { WebhookDeliveryModel } from '../models/WebhookDelivery.js';
import { ResourceSnapshotModel } from '../models/ResourceSnapshot.js';
import { ActivityModel } from '../models/Activity.js';
import { logger } from '../utils/logger.js';

export async function connectMongo(config) {
  if (!config.mongodbUri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }

  // On some Windows setups Node's c-ares DNS defaults to 127.0.0.1 which refuses SRV lookups.
  if (config.mongodbUri.startsWith('mongodb+srv://')) {
    const currentDns = dns.getServers();
    if (currentDns.length === 0 || currentDns.every((ip) => ip === '127.0.0.1' || ip === '::1')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  }

  await mongoose.connect(config.mongodbUri, {
    serverSelectionTimeoutMS: 10000,
  });

  // Explicitly ensure collections and indexes are initialized on startup
  await Promise.all([
    StoreModel.createCollection(),
    WebhookDeliveryModel.createCollection(),
    ResourceSnapshotModel.createCollection(),
    ActivityModel.createCollection(),
  ]);
  await Promise.all([
    StoreModel.syncIndexes(),
    WebhookDeliveryModel.syncIndexes(),
    ResourceSnapshotModel.syncIndexes(),
    ActivityModel.syncIndexes(),
  ]);

  logger.info('Connected to MongoDB and ensured collections/indexes');
  return mongoose.connection;
}
