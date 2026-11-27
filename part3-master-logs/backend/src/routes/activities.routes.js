import { Router } from 'express';
import { serializeActivity } from '../services/outboxWorker.js';
import { buildActivitiesCsv } from '../utils/csv.js';

function buildFieldDiffs(activity) {
  if (!activity.changedFields || activity.changedFields.length === 0) return [];
  return activity.changedFields.map((field) => ({
    field,
    before: activity.previousValues ? activity.previousValues[field] ?? null : null,
    after: activity.updatedValues ? activity.updatedValues[field] ?? null : null,
  }));
}

export function createActivitiesRouter(auditStore, sseHub) {
  const router = Router();

  router.get('/stream', (req, res) => {
    const storeId = req.query.storeId && req.query.storeId !== 'all' ? String(req.query.storeId) : null;
    const unsubscribe = sseHub.subscribe(res, storeId);
    req.on('close', unsubscribe);
  });

  router.get('/summary', async (req, res, next) => {
    try {
      const summary = await auditStore.getSummary(req.query);
      res.json(summary);
    } catch (err) {
      next(err);
    }
  });

  router.get('/export', async (req, res, next) => {
    try {
      const { rows } = await auditStore.queryActivities(req.query, { page: 1, limit: 2000 });
      const serialized = rows.map(serializeActivity);
      const csv = buildActivitiesCsv(serialized);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="shopify-master-audit-logs.csv"');
      res.send(csv);
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const { total, rows } = await auditStore.queryActivities(req.query, { page, limit });

      res.json({
        activities: rows.map(serializeActivity),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          hasNextPage: (page - 1) * limit + rows.length < total,
          hasPrevPage: page > 1,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const doc = await auditStore.getActivityById(req.params.id);
      if (!doc) {
        return res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
      }
      const serialized = serializeActivity(doc);
      return res.json({
        activity: {
          ...serialized,
          fieldDiffs: buildFieldDiffs(serialized),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
