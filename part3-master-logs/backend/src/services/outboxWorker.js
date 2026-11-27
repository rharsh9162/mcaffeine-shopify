import { normalizeEvent } from './eventNormalizer.js';
import { extractComparableSnapshot, computeSnapshotDiff } from './snapshotDiff.js';
import { formatUtcToIst, isOutsideApprovedWindowIst } from '../utils/time.js';
import { logger } from '../utils/logger.js';

export function serializeActivity(doc) {
  const eventTs = doc.eventTimestampUtc instanceof Date
    ? doc.eventTimestampUtc.toISOString()
    : doc.eventTimestampUtc;
  const receivedTs = doc.receivedAtUtc instanceof Date
    ? doc.receivedAtUtc.toISOString()
    : doc.receivedAtUtc;

  return {
    id: doc.id || String(doc._id),
    storeId: String(doc.storeId),
    storeName: doc.storeName ?? null,
    shopDomain: doc.shopDomain ?? null,
    sourceEventId: doc.sourceEventId,
    category: doc.category,
    resourceType: doc.resourceType,
    resourceId: doc.resourceId,
    resourceName: doc.resourceName,
    action: doc.action,
    description: doc.description,
    actorId: doc.actorId ?? null,
    actorName: doc.actorName,
    actorType: doc.actorType,
    attributionComplete: Boolean(doc.attributionComplete),
    source: doc.source,
    changedFields: doc.changedFields || [],
    previousValues: doc.previousValues ?? null,
    updatedValues: doc.updatedValues ?? null,
    diffStatus: doc.diffStatus,
    outsideDeploymentWindow: Boolean(doc.outsideDeploymentWindow),
    eventTimestampUtc: eventTs,
    eventTimestampIst: formatUtcToIst(eventTs),
    receivedAtUtc: receivedTs,
    receivedAtIst: formatUtcToIst(receivedTs),
    ingestionDelayMs:
      receivedTs && eventTs
        ? Math.max(0, new Date(receivedTs).getTime() - new Date(eventTs).getTime())
        : null,
    metadata: doc.metadata || {},
  };
}

/**
 * Processes a single queued delivery:
 * normalizes payload -> enriches actor -> diffs snapshot -> persists activity -> marks processed.
 */
export async function processDeliveryRecord(auditStore, delivery, { actorEnricher, config, sseHub }) {
  const store = await auditStore.findStoreById(String(delivery.storeId));
  if (!store) {
    throw new Error(`Store ${delivery.storeId} not found for delivery ${delivery.id}`);
  }

  const normalized = normalizeEvent({
    topic: delivery.topic,
    source: delivery.source,
    deliveryId: delivery.deliveryId,
    payload: delivery.payload,
    receivedAtUtc: delivery.receivedAtUtc,
  });

  const actor = await actorEnricher.resolveActor({
    store,
    normalizedEvent: normalized,
    payload: delivery.payload,
  });

  const existingSnap = await auditStore.getSnapshot(
    store.id,
    normalized.resourceType,
    normalized.resourceId
  );
  const prevSnapshot = existingSnap?.snapshot ?? null;
  const nextSnapshot =
    normalized.action === 'deleted'
      ? null
      : extractComparableSnapshot(normalized.resourceType, delivery.payload);

  const diff = computeSnapshotDiff(normalized.action, prevSnapshot, nextSnapshot);
  const outsideWindow = isOutsideApprovedWindowIst(
    normalized.eventTimestampUtc,
    config.approvedWindowStartIst,
    config.approvedWindowEndIst
  );

  // Guard against out-of-order events overwriting a newer snapshot
  const isOutOfOrder =
    existingSnap?.snapshotUpdatedAtUtc &&
    new Date(normalized.eventTimestampUtc).getTime() <
      new Date(existingSnap.snapshotUpdatedAtUtc).getTime();

  if (!isOutOfOrder) {
    if (normalized.action === 'deleted') {
      await auditStore.deleteSnapshot(store.id, normalized.resourceType, normalized.resourceId);
    } else if (nextSnapshot) {
      await auditStore.upsertSnapshot(
        store.id,
        normalized.resourceType,
        normalized.resourceId,
        nextSnapshot,
        normalized.eventTimestampUtc
      );
    }
  }

  const saved = await auditStore.createActivity({
    storeId: store.id,
    deliveryId: delivery.id,
    sourceEventId: normalized.sourceEventId,
    category: normalized.category,
    resourceType: normalized.resourceType,
    resourceId: normalized.resourceId,
    resourceName: normalized.resourceName,
    action: normalized.action,
    description: normalized.description,
    actorId: actor.actorId,
    actorName: actor.actorName,
    actorType: actor.actorType,
    attributionComplete: actor.attributionComplete,
    source: normalized.source,
    changedFields: isOutOfOrder ? [] : diff.changedFields,
    previousValues: isOutOfOrder ? null : diff.previousValues,
    updatedValues: isOutOfOrder ? null : diff.updatedValues,
    diffStatus: isOutOfOrder ? 'unavailable' : diff.diffStatus,
    outsideDeploymentWindow: outsideWindow,
    eventTimestampUtc: new Date(normalized.eventTimestampUtc),
    receivedAtUtc: new Date(delivery.receivedAtUtc),
    metadata: {
      topic: delivery.topic,
      enrichmentNote: actor.enrichmentNote,
      outOfOrderSkippedSnapshot: Boolean(isOutOfOrder),
    },
  });

  await auditStore.markDeliveryProcessed(delivery.id);

  const serialized = serializeActivity({
    ...saved,
    storeName: store.storeName,
    shopDomain: store.shopDomain,
  });
  sseHub?.broadcast(serialized);
  return serialized;
}

/**
 * Lightweight MongoDB-backed outbox worker (no Redis/BullMQ required).
 */
export function createOutboxWorker(auditStore, { actorEnricher, config, sseHub }) {
  let timer = null;
  let running = false;

  async function processOnce() {
    if (running) return 0;
    running = true;
    let processedCount = 0;

    try {
      while (true) {
        const delivery = await auditStore.claimNextDelivery();
        if (!delivery) break;

        try {
          await processDeliveryRecord(auditStore, delivery, { actorEnricher, config, sseHub });
          processedCount += 1;
        } catch (err) {
          const nextRetryCount = (delivery.retryCount || 0) + 1;
          const isDeadLetter = nextRetryCount >= (delivery.maxRetries || config.maxDeliveryRetries);
          const backoffMs = Math.min(60000, 5000 * 2 ** (nextRetryCount - 1));

          await auditStore.markDeliveryFailed(delivery.id, {
            retryCount: nextRetryCount,
            isDeadLetter,
            nextRetryAt: new Date(Date.now() + backoffMs),
            errorSummary: err.message?.slice(0, 500) || 'Unknown processing error',
          });

          logger.error('Outbox delivery processing failed', {
            deliveryId: delivery.id,
            retryCount: nextRetryCount,
            deadLetter: isDeadLetter,
            error: err.message,
          });
        }
      }
    } finally {
      running = false;
    }

    return processedCount;
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => {
      processOnce().catch((err) => {
        logger.error('Outbox worker poll error', { error: err.message });
      });
    }, config.workerPollIntervalMs || 3000);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function triggerNow() {
    setImmediate(() => {
      processOnce().catch((err) => {
        logger.error('Outbox immediate trigger error', { error: err.message });
      });
    });
  }

  return { start, stop, processOnce, triggerNow };
}
