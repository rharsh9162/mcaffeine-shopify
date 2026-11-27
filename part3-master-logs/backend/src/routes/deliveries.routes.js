import { Router } from 'express';

export function createDeliveriesRouter(pool, outboxWorker) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const limit = Math.min(Number(req.query.limit) || 40, 100);
      const result = await pool.query(
        `SELECT d.id, d.store_id, s.store_name, s.shop_domain, d.topic, d.source,
                d.delivery_id, d.processing_status, d.retry_count, d.max_retries,
                d.error_summary, d.received_at_utc, d.processed_at_utc
         FROM webhook_deliveries d
         LEFT JOIN stores s ON s.id = d.store_id
         ORDER BY d.received_at_utc DESC
         LIMIT $1`,
        [limit]
      );
      res.json({ deliveries: result.rows });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/retry', async (req, res, next) => {
    try {
      const result = await pool.query(
        `UPDATE webhook_deliveries
         SET processing_status = 'pending', next_retry_at = NOW(), error_summary = NULL
         WHERE id = $1 AND processing_status IN ('failed', 'dead_letter')
         RETURNING id, processing_status`,
        [req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({
          error: 'DELIVERY_NOT_RETRYABLE',
          message: 'Delivery not found or not in failed/dead_letter status',
        });
      }
      outboxWorker.triggerNow();
      return res.json({ queued: true, delivery: result.rows[0] });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
