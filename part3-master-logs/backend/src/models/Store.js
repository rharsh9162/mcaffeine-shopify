import mongoose from 'mongoose';

const storeSchema = new mongoose.Schema(
  {
    storeName: { type: String, required: true, trim: true },
    shopDomain: { type: String, required: true, unique: true, lowercase: true, trim: true },
    installationStatus: {
      type: String,
      enum: ['connected', 'disconnected', 'paused'],
      default: 'connected',
    },
    encryptedToken: { type: String, default: null },
    webhookSecretEncrypted: { type: String, default: null },
    tokenReference: { type: String, default: 'webhook-only' },
    apiVersion: { type: String, default: '2026-01' },
  },
  {
    collection: 'stores',
    timestamps: { createdAt: 'connectedAt', updatedAt: 'updatedAt' },
  }
);

export const StoreModel = mongoose.models.Store || mongoose.model('Store', storeSchema);
