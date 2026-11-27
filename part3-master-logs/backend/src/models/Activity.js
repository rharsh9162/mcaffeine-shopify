import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true },
    deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'WebhookDelivery', default: null },
    sourceEventId: { type: String, required: true },
    category: { type: String, required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    resourceName: { type: String, required: true },
    action: { type: String, required: true },
    description: { type: String, required: true },
    actorId: { type: String, default: null },
    actorName: { type: String, default: 'Unknown / not supplied by event source' },
    actorType: {
      type: String,
      enum: ['human_staff', 'collaborator', 'app', 'api_integration', 'deployment_system', 'unknown'],
      default: 'unknown',
    },
    attributionComplete: { type: Boolean, default: false },
    source: { type: String, default: 'shopify_webhook' },
    changedFields: { type: [String], default: [] },
    previousValues: { type: mongoose.Schema.Types.Mixed, default: null },
    updatedValues: { type: mongoose.Schema.Types.Mixed, default: null },
    diffStatus: {
      type: String,
      enum: ['available', 'first_seen_baseline', 'unavailable'],
      default: 'unavailable',
    },
    outsideDeploymentWindow: { type: Boolean, default: false },
    eventTimestampUtc: { type: Date, required: true },
    receivedAtUtc: { type: Date, default: () => new Date() },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  {
    collection: 'activities',
  }
);

activitySchema.index({ storeId: 1, eventTimestampUtc: -1 });
activitySchema.index({ category: 1, action: 1, actorType: 1 });
activitySchema.index({ eventTimestampUtc: -1 });

export const ActivityModel =
  mongoose.models.Activity || mongoose.model('Activity', activitySchema);
