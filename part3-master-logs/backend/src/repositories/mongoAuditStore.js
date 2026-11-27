import mongoose from 'mongoose';
import { StoreModel } from '../models/Store.js';
import { WebhookDeliveryModel } from '../models/WebhookDelivery.js';
import { ResourceSnapshotModel } from '../models/ResourceSnapshot.js';
import { ActivityModel } from '../models/Activity.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildActivityFilter(query = {}) {
  const filter = {};
  if (query.storeId && query.storeId !== 'all') {
    if (!mongoose.isValidObjectId(query.storeId)) {
      filter.storeId = new mongoose.Types.ObjectId('000000000000000000000000');
    } else {
      filter.storeId = new mongoose.Types.ObjectId(query.storeId);
    }
  }
  if (query.category && query.category !== 'all') {
    filter.category = query.category;
  }
  if (query.action && query.action !== 'all') {
    filter.action = query.action;
  }
  if (query.actorType && query.actorType !== 'all') {
    filter.actorType = query.actorType;
  }
  if (query.unattributedOnly === 'true') {
    filter.actorType = 'unknown';
  }
  if (query.outsideWindowOnly === 'true') {
    filter.outsideDeploymentWindow = true;
  }
  if (query.from || query.to) {
    filter.eventTimestampUtc = {};
    if (query.from) {
      const d = new Date(query.from);
      if (!Number.isNaN(d.getTime())) filter.eventTimestampUtc.$gte = d;
    }
    if (query.to) {
      const d = new Date(query.to);
      if (!Number.isNaN(d.getTime())) filter.eventTimestampUtc.$lte = d;
    }
    if (Object.keys(filter.eventTimestampUtc).length === 0) {
      delete filter.eventTimestampUtc;
    }
  }
  if (query.search && String(query.search).trim()) {
    const rx = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { resourceName: rx },
      { resourceId: rx },
      { description: rx },
      { actorName: rx },
    ];
  }
  return filter;
}

export function createMongoAuditStore() {
  return {
    async ping() {
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB connection is not active');
      }
      await mongoose.connection.db.admin().ping();
    },

    async upsertStore(data) {
      const existing = await StoreModel.findOne({ shopDomain: data.shopDomain });
      if (!existing) {
        const created = await StoreModel.create({
          storeName: data.storeName,
          shopDomain: data.shopDomain,
          installationStatus: 'connected',
          encryptedToken: data.encryptedToken ?? null,
          webhookSecretEncrypted: data.webhookSecretEncrypted ?? null,
          tokenReference: data.encryptedToken ? 'enc:aes-256-gcm' : 'webhook-only',
          apiVersion: data.apiVersion || '2026-01',
        });
        return created.toObject();
      }

      existing.storeName = data.storeName;
      existing.installationStatus = 'connected';
      existing.apiVersion = data.apiVersion || existing.apiVersion;
      if (data.encryptedToken) {
        existing.encryptedToken = data.encryptedToken;
        existing.tokenReference = 'enc:aes-256-gcm';
      }
      if (data.webhookSecretEncrypted) {
        existing.webhookSecretEncrypted = data.webhookSecretEncrypted;
      }
      await existing.save();
      return existing.toObject();
    },

    async listStores() {
      const [stores, counts] = await Promise.all([
        StoreModel.find().sort({ connectedAt: -1 }).lean(),
        ActivityModel.aggregate([
          { $group: { _id: '$storeId', count: { $sum: 1 } } },
        ]),
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
      return stores.map((s) => ({
        ...s,
        id: String(s._id),
        activityCount: countMap.get(String(s._id)) || 0,
      }));
    },

    async findStoreByDomain(shopDomain) {
      const doc = await StoreModel.findOne({ shopDomain: shopDomain.toLowerCase() }).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    },

    async findStoreById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await StoreModel.findById(id).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    },

    async disconnectStore(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await StoreModel.findByIdAndUpdate(
        id,
        { $set: { installationStatus: 'disconnected' } },
        { new: true }
      ).lean();
      return updated ? { ...updated, id: String(updated._id) } : null;
    },

    async enqueueDelivery({ storeId, topic, source, deliveryId, payload, headers, maxRetries }) {
      try {
        const doc = await WebhookDeliveryModel.create({
          storeId,
          topic,
          source,
          deliveryId,
          payload,
          headers,
          maxRetries,
          processingStatus: 'pending',
          nextRetryAt: new Date(),
          receivedAtUtc: new Date(),
        });
        return { duplicate: false, id: String(doc._id) };
      } catch (err) {
        if (err?.code === 11000) {
          return { duplicate: true, id: null };
        }
        throw err;
      }
    },

    async claimNextDelivery() {
      const doc = await WebhookDeliveryModel.findOneAndUpdate(
        {
          processingStatus: { $in: ['pending', 'failed'] },
          nextRetryAt: { $lte: new Date() },
        },
        { $set: { processingStatus: 'processing' } },
        { sort: { receivedAtUtc: 1 }, new: true }
      ).lean();
      return doc ? { ...doc, id: String(doc._id) } : null;
    },

    async markDeliveryProcessed(id) {
      await WebhookDeliveryModel.findByIdAndUpdate(id, {
        $set: {
          processingStatus: 'processed',
          processedAtUtc: new Date(),
          errorSummary: null,
        },
      });
    },

    async markDeliveryFailed(id, { retryCount, isDeadLetter, nextRetryAt, errorSummary }) {
      await WebhookDeliveryModel.findByIdAndUpdate(id, {
        $set: {
          processingStatus: isDeadLetter ? 'dead_letter' : 'failed',
          retryCount,
          nextRetryAt,
          errorSummary,
        },
      });
    },

    async listDeliveries(limit = 40) {
      const docs = await WebhookDeliveryModel.find()
        .populate('storeId', 'storeName shopDomain')
        .sort({ receivedAtUtc: -1 })
        .limit(limit)
        .lean();

      return docs.map((d) => ({
        id: String(d._id),
        store_id: d.storeId?._id ? String(d.storeId._id) : String(d.storeId || ''),
        store_name: d.storeId?.storeName || null,
        shop_domain: d.storeId?.shopDomain || null,
        topic: d.topic,
        source: d.source,
        delivery_id: d.deliveryId,
        processing_status: d.processingStatus,
        retry_count: d.retryCount,
        max_retries: d.maxRetries,
        error_summary: d.errorSummary,
        received_at_utc: d.receivedAtUtc,
        processed_at_utc: d.processedAtUtc,
      }));
    },

    async retryDelivery(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await WebhookDeliveryModel.findOneAndUpdate(
        { _id: id, processingStatus: { $in: ['failed', 'dead_letter'] } },
        {
          $set: {
            processingStatus: 'pending',
            nextRetryAt: new Date(),
            errorSummary: null,
          },
        },
        { new: true }
      ).lean();
      return updated ? { id: String(updated._id), processing_status: updated.processingStatus } : null;
    },

    async getSnapshot(storeId, resourceType, resourceId) {
      return ResourceSnapshotModel.findOne({ storeId, resourceType, resourceId }).lean();
    },

    async upsertSnapshot(storeId, resourceType, resourceId, snapshot, snapshotUpdatedAtUtc) {
      await ResourceSnapshotModel.findOneAndUpdate(
        { storeId, resourceType, resourceId },
        { $set: { snapshot, snapshotUpdatedAtUtc: new Date(snapshotUpdatedAtUtc) } },
        { upsert: true, new: true }
      );
    },

    async deleteSnapshot(storeId, resourceType, resourceId) {
      await ResourceSnapshotModel.deleteOne({ storeId, resourceType, resourceId });
    },

    async createActivity(docInput) {
      const created = await ActivityModel.create(docInput);
      return { ...created.toObject(), id: String(created._id) };
    },

    async queryActivities(query = {}, { page = 1, limit = 20 } = {}) {
      const filter = buildActivityFilter(query);
      const skip = (page - 1) * limit;

      const [total, rows] = await Promise.all([
        ActivityModel.countDocuments(filter),
        ActivityModel.find(filter)
          .populate('storeId', 'storeName shopDomain')
          .sort({ eventTimestampUtc: -1, receivedAtUtc: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
      ]);

      return {
        total,
        rows: rows.map((r) => ({
          ...r,
          id: String(r._id),
          storeId: r.storeId?._id ? String(r.storeId._id) : String(r.storeId),
          storeName: r.storeId?.storeName || null,
          shopDomain: r.storeId?.shopDomain || null,
        })),
      };
    },

    async getActivityById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const r = await ActivityModel.findById(id)
        .populate('storeId', 'storeName shopDomain')
        .lean();
      if (!r) return null;
      return {
        ...r,
        id: String(r._id),
        storeId: r.storeId?._id ? String(r.storeId._id) : String(r.storeId),
        storeName: r.storeId?.storeName || null,
        shopDomain: r.storeId?.shopDomain || null,
      };
    },

    async getSummary(query = {}) {
      const filter = buildActivityFilter(query);
      const [
        totalActivities,
        unattributedCount,
        outsideWindowCount,
        withDiffCount,
        byCategory,
        byActorType,
        stores,
        storeCounts,
        deadLetterCount,
      ] = await Promise.all([
        ActivityModel.countDocuments(filter),
        ActivityModel.countDocuments({ ...filter, actorType: 'unknown' }),
        ActivityModel.countDocuments({ ...filter, outsideDeploymentWindow: true }),
        ActivityModel.countDocuments({ ...filter, diffStatus: 'available' }),
        ActivityModel.aggregate([
          { $match: filter },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $project: { _id: 0, category: '$_id', count: 1 } },
          { $sort: { count: -1 } },
        ]),
        ActivityModel.aggregate([
          { $match: filter },
          { $group: { _id: '$actorType', count: { $sum: 1 } } },
          { $project: { _id: 0, actorType: '$_id', count: 1 } },
          { $sort: { count: -1 } },
        ]),
        StoreModel.find().lean(),
        ActivityModel.aggregate([
          { $group: { _id: '$storeId', count: { $sum: 1 } } },
        ]),
        WebhookDeliveryModel.countDocuments({ processingStatus: 'dead_letter' }),
      ]);

      const countMap = new Map(storeCounts.map((c) => [String(c._id), c.count]));
      const byStore = stores
        .map((s) => ({
          id: String(s._id),
          storeName: s.storeName,
          shopDomain: s.shopDomain,
          installationStatus: s.installationStatus,
          count: countMap.get(String(s._id)) || 0,
        }))
        .sort((a, b) => b.count - a.count);

      return {
        totals: {
          totalActivities,
          unattributedCount,
          outsideWindowCount,
          withDiffCount,
          deadLetterCount,
          connectedStores: stores.filter((s) => s.installationStatus === 'connected').length,
        },
        byCategory,
        byActorType,
        byStore,
      };
    },
  };
}
