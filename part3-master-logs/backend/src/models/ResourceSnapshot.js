import mongoose from 'mongoose';

const resourceSnapshotSchema = new mongoose.Schema(
  {
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    snapshotUpdatedAtUtc: { type: Date, required: true },
  },
  {
    collection: 'resource_snapshots',
  }
);

resourceSnapshotSchema.index({ storeId: 1, resourceType: 1, resourceId: 1 }, { unique: true });

export const ResourceSnapshotModel =
  mongoose.models.ResourceSnapshot || mongoose.model('ResourceSnapshot', resourceSnapshotSchema);
