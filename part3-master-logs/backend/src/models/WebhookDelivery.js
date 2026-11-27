import mongoose from 'mongoose';

const webhookDeliverySchema = new mongoose.Schema(
  {
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true },
    topic: { type: String, required: true },
    source: { type: String, default: 'shopify_webhook' },
    deliveryId: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    headers: { type: mongoose.Schema.Types.Mixed, default: {} },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'processed', 'failed', 'dead_letter'],
      default: 'pending',
    },
    retryCount: { type: Number, default: 0 },
    maxRetries: { type: Number, default: 3 },
    nextRetryAt: { type: Date, default: () => new Date() },
    errorSummary: { type: String, default: null },
    receivedAtUtc: { type: Date, default: () => new Date() },
    processedAtUtc: { type: Date, default: null },
  },
  {
    collection: 'webhook_deliveries',
  }
);

webhookDeliverySchema.index({ storeId: 1, deliveryId: 1 }, { unique: true });
webhookDeliverySchema.index({ processingStatus: 1, nextRetryAt: 1 });

export const WebhookDeliveryModel =
  mongoose.models.WebhookDelivery || mongoose.model('WebhookDelivery', webhookDeliverySchema);
