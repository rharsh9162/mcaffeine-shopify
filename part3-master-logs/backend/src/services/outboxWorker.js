import { normalizeEvent } from './eventNormalizer.js';
import { extractComparableSnapshot, computeSnapshotDiff } from './snapshotDiff.js';
import { formatUtcToIst, isOutsideApprovedWindowIst } from '../utils/time.js';
import { logger } from '../utils/logger.js';

export function serializeActivityRow(row) {
  return {
    id: row.id,
    storeId: row.store_id,
    storeName: row.store_name ?? null,
    shopDomain: row.shop_domain ?? null,
    sourceEventId: row.source_event_id,
    category: row.category,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    resourceName: row.resource_name,
    action: row.action,
    description: row.description,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorType: row.actor_type,
    attributionComplete: row.attribution_complete,
    source: row.source,
    changedFields: row.changed_fields || [],
    previousValues: row.previous_values,
    updatedValues: row.updated_values,
    diffStatus: row.diff_status,
    outsideDeploymentWindow: row.outside_deployment_window,
    eventTimestampUtc: row.event_timestamp_utc,
    eventTimestampIst: formatUtcToIst(row.event_timestamp_utc),
    receivedAtUtc: row.received_at_utc,
    receivedAtIst: formatUtcToIst(row.received_at_utc),
    ingestionDelayMs:
      row.received_at_utc && row.event_timestamp_utc
        ? Math.max(0, new Date(row.received_at_utc).getTime() - new Date(row.event_timestamp_utc).getTime())
        : null,
    metadata: row.metadata || {},
  };
}

/**
 * Processes a single queued delivery inside a transaction:
 * normalizes payload -> enriches actor -> diffs snapshot -> writes activity -> updates delivery status.
 */
export async function processDeliveryRecord(pool, delivery, { actorEnricher, config, sseHub }) {
  const storeRes = await pool.query('SELECT * FROM stores WHERE id = $1', [delivery.store_id]);
  const store = storeRes.rows[0];
  if (!store) {
    throw new Error(`Store ${delivery.store_id} not found for delivery ${delivery.id}`);
  }

  const normalized = normalizeEvent({
    topic: delivery.topic,
    source: delivery.source,
    deliveryId: delivery.delivery_id,
    payload: delivery.payload,
    receivedAtUtc: delivery.received_at_utc,
  });

  const actor = await actorEnricher.resolveActor({
    store,
    normalizedEvent: normalized,
    payload: delivery.payload,
  });

  const snapRes = await pool.query(
    `SELECT snapshot, snapshot_updated_at_utc
     FROM resource_snapshots
     WHERE store_id = $1 AND resource_type = $2 AND resource_id = $3`,
    [store.id, normalized.resourceType, normalized.resourceId]
  );
  const existingSnapshotRow = snapRes.rows[0] || null;
  const prevSnapshot = existingSnapshotRow?.snapshot ?? null;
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
    existingSnapshotRow?.snapshot_updated_at_utc &&
    new Date(normalized.eventTimestampUtc).getTime() <
      new Date(existingSnapshotRow.snapshot_updated_at_utc).getTime();

  await pool.query('BEGIN');
  try {
    if (!isOutOfOrder) {
      if (normalized.action === 'deleted') {
        await pool.query(
          `DELETE FROM resource_snapshots WHERE store_id = $1 AND resource_type = $2 AND resource_id = $3`,
          [store.id, normalized.resourceType, normalized.resourceId]
        );
      } else if (nextSnapshot) {
        await pool.query(
          `INSERT INTO resource_snapshots (store_id, resource_type, resource_id, snapshot, snapshot_updated_at_utc)
           VALUES ($1, $2, $3, $4::jsonb, $5::timestamptz)
           ON CONFLICT (store_id, resource_type, resource_id)
           DO UPDATE SET snapshot = EXCLUDED.snapshot, snapshot_updated_at_utc = EXCLUDED.snapshot_updated_at_utc`,
          [
            store.id,
            normalized.resourceType,
            normalized.resourceId,
            JSON.stringify(nextSnapshot),
            normalized.eventTimestampUtc,
          ]
        );
      }
    }

    const insertActivity = await pool.query(
      `INSERT INTO activities (
        store_id, delivery_id, source_event_id, category, resource_type, resource_id,
        resource_name, action, description, actor_id, actor_name, actor_type,
        attribution_complete, source, changed_fields, previous_values, updated_values,
        diff_status, outside_deployment_window, event_timestamp_utc, received_at_utc, metadata
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12,
        $13, $14, $15::jsonb, $16::jsonb, $17::jsonb,
        $18, $19, $20::timestamptz, $21::timestamptz, $22::jsonb
      )
      RETURNING *`,
      [
        store.id,
        delivery.id,
        normalized.sourceEventId,
        normalized.category,
        normalized.resourceType,
        normalized.resourceId,
        normalized.resourceName,
        normalized.action,
        normalized.description,
        actor.actorId,
        actor.actorName,
        actor.actorType,
        actor.attributionComplete,
        normalized.source,
        JSON.stringify(isOutOfOrder ? [] : diff.changedFields),
        isOutOfOrder || !diff.previousValues ? null : JSON.stringify(diff.previousValues),
        isOutOfOrder || !diff.updatedValues ? null : JSON.stringify(diff.updatedValues),
        isOutOfOrder ? 'unavailable' : diff.diffStatus,
        outsideWindow,
        normalized.eventTimestampUtc,
        delivery.received_at_utc,
        JSON.stringify({
          topic: delivery.topic,
          enrichmentNote: actor.enrichmentNote,
          outOfOrderSkippedSnapshot: Boolean(isOutOfOrder),
        }),
      ]
    );

    await pool.query(
      `UPDATE webhook_deliveries
       SET processing_status = 'processed', processed_at_utc = NOW(), error_summary = NULL
       WHERE id = $1`,
      [delivery.id]
    );

    await pool.query('COMMIT');

    const serialized = serializeActivityRow({
      ...insertActivity.rows[0],
      store_name: store.store_name,
      shop_domain: store.shop_domain,
    });
    sseHub?.broadcast(serialized);
    return serialized;
  } catch (err) {
    await pool.query('ROLLBACK');
    throw err;
  }
}

/**
 * Lightweight PostgreSQL-backed outbox worker (no Redis/BullMQ required).
 */
export function createOutboxWorker(pool, { actorEnricher, config, sseHub }) {
  let timer = null;
  let running = false;

  async function processOnce() {
    if (running) return 0;
    running = true;
    let processedCount = 0;

    try {
      while (true) {
        const claimRes = await pool.query(
          `UPDATE webhook_deliveries
           SET processing_status = 'processing'
           WHERE id = (
             SELECT id FROM webhook_deliveries
             WHERE processing_status IN ('pending', 'failed')
               AND next_retry_at <= NOW()
             ORDER BY received_at_utc ASC
             FOR UPDATE SKIP LOCKED
             LIMIT 1
           )
           RETURNING *`
        );

        const delivery = claimRes.rows[0];
        if (!delivery) break;

        try {
          await processDeliveryRecord(pool, delivery, { actorEnricher, config, sseHub });
          processedCount += 1;
        } catch (err) {
          const nextRetryCount = (delivery.retry_count || 0) + 1;
          const isDeadLetter = nextRetryCount >= (delivery.max_retries || config.maxDeliveryRetries);
          const backoffSec = Math.min(60, 5 * 2 ** (nextRetryCount - 1));

          await pool.query(
            `UPDATE webhook_deliveries
             SET processing_status = $1,
                 retry_count = $2,
                 next_retry_at = NOW() + ($3 || ' seconds')::interval,
                 error_summary = $4
             WHERE id = $5`,
            [
              isDeadLetter ? 'dead_letter' : 'failed',
              nextRetryCount,
              String(backoffSec),
              err.message?.slice(0, 500) || 'Unknown processing error',
              delivery.id,
            ]
          );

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
