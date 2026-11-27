import { Router } from 'express';

export function createDeliveriesRouter(auditStore, outboxWorker) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const limit = Math.min(Number(req.query.limit) || 40, 100);
      const deliveries = await auditStore.listDeliveries(limit);
      res.json({ deliveries });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/retry', async (req, res, next) => {
    try {
      const delivery = await auditStore.retryDelivery(req.params.id);
      if (!delivery) {
        return res.status(404).json({
          error: 'DELIVERY_NOT_RETRYABLE',
          message: 'Delivery not found or not in failed/dead_letter status',
        });
      }
      outboxWorker.triggerNow();
      return res.json({ queued: true, delivery });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
