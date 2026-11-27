import { Router } from 'express';
import { serializeActivityRow } from '../services/outboxWorker.js';
import { buildActivitiesCsv } from '../utils/csv.js';

function buildWhereClause(query) {
  const conditions = [];
  const params = [];

  if (query.storeId && query.storeId !== 'all') {
    params.push(query.storeId);
    conditions.push(`a.store_id = $${params.length}`);
  }
  if (query.category && query.category !== 'all') {
    params.push(query.category);
    conditions.push(`a.category = $${params.length}`);
  }
  if (query.action && query.action !== 'all') {
    params.push(query.action);
    conditions.push(`a.action = $${params.length}`);
  }
  if (query.actorType && query.actorType !== 'all') {
    params.push(query.actorType);
    conditions.push(`a.actor_type = $${params.length}`);
  }
  if (query.unattributedOnly === 'true') {
    conditions.push(`a.actor_type = 'unknown'`);
  }
  if (query.outsideWindowOnly === 'true') {
    conditions.push(`a.outside_deployment_window = TRUE`);
  }
  if (query.from) {
    const d = new Date(query.from);
    if (!Number.isNaN(d.getTime())) {
      params.push(d.toISOString());
      conditions.push(`a.event_timestamp_utc >= $${params.length}::timestamptz`);
    }
  }
  if (query.to) {
    const d = new Date(query.to);
    if (!Number.isNaN(d.getTime())) {
      params.push(d.toISOString());
      conditions.push(`a.event_timestamp_utc <= $${params.length}::timestamptz`);
    }
  }
  if (query.search && String(query.search).trim()) {
    params.push(`%${String(query.search).trim()}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(a.resource_name ILIKE ${p} OR a.resource_id ILIKE ${p} OR a.description ILIKE ${p} OR a.actor_name ILIKE ${p})`
    );
  }

  return {
    whereSql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function buildFieldDiffs(activity) {
  if (!activity.changedFields || activity.changedFields.length === 0) return [];
  return activity.changedFields.map((field) => ({
    field,
    before: activity.previousValues ? activity.previousValues[field] ?? null : null,
    after: activity.updatedValues ? activity.updatedValues[field] ?? null : null,
  }));
}

export function createActivitiesRouter(pool, sseHub) {
  const router = Router();

  router.get('/stream', (req, res) => {
    const storeId = req.query.storeId && req.query.storeId !== 'all' ? String(req.query.storeId) : null;
    const unsubscribe = sseHub.subscribe(res, storeId);
    req.on('close', unsubscribe);
  });

  router.get('/summary', async (req, res, next) => {
    try {
      const { whereSql, params } = buildWhereClause(req.query);

      const [totalsRes, byCategoryRes, byActorRes, byStoreRes, dlqRes] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(*)::int AS total_activities,
             COUNT(*) FILTER (WHERE a.actor_type = 'unknown')::int AS unattributed_count,
             COUNT(*) FILTER (WHERE a.outside_deployment_window = TRUE)::int AS outside_window_count,
             COUNT(*) FILTER (WHERE a.diff_status = 'available')::int AS with_diff_count
           FROM activities a ${whereSql}`,
          params
        ),
        pool.query(
          `SELECT a.category, COUNT(*)::int AS count
           FROM activities a ${whereSql}
           GROUP BY a.category
           ORDER BY count DESC`,
          params
        ),
        pool.query(
          `SELECT a.actor_type AS "actorType", COUNT(*)::int AS count
           FROM activities a ${whereSql}
           GROUP BY a.actor_type
           ORDER BY count DESC`,
          params
        ),
        pool.query(
          `SELECT s.id, s.store_name AS "storeName", s.shop_domain AS "shopDomain",
                  s.installation_status AS "installationStatus", COUNT(a.id)::int AS count
           FROM stores s
           LEFT JOIN activities a ON a.store_id = s.id
           GROUP BY s.id
           ORDER BY count DESC`
        ),
        pool.query(
          `SELECT COUNT(*)::int AS dead_letter_count
           FROM webhook_deliveries
           WHERE processing_status = 'dead_letter'`
        ),
      ]);

      const totals = totalsRes.rows[0] || {};
      res.json({
        totals: {
          totalActivities: totals.total_activities || 0,
          unattributedCount: totals.unattributed_count || 0,
          outsideWindowCount: totals.outside_window_count || 0,
          withDiffCount: totals.with_diff_count || 0,
          deadLetterCount: dlqRes.rows[0]?.dead_letter_count || 0,
          connectedStores: byStoreRes.rows.filter((s) => s.installationStatus === 'connected').length,
        },
        byCategory: byCategoryRes.rows,
        byActorType: byActorRes.rows,
        byStore: byStoreRes.rows,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/export', async (req, res, next) => {
    try {
      const { whereSql, params } = buildWhereClause(req.query);
      const result = await pool.query(
        `SELECT a.*, s.store_name, s.shop_domain
         FROM activities a
         JOIN stores s ON s.id = a.store_id
         ${whereSql}
         ORDER BY a.event_timestamp_utc DESC
         LIMIT 2000`,
        params
      );

      const serialized = result.rows.map(serializeActivityRow);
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
      const offset = (page - 1) * limit;

      const { whereSql, params } = buildWhereClause(req.query);

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM activities a ${whereSql}`,
        params
      );
      const total = countRes.rows[0]?.total || 0;

      const listParams = [...params, limit, offset];
      const rowsRes = await pool.query(
        `SELECT a.*, s.store_name, s.shop_domain
         FROM activities a
         JOIN stores s ON s.id = a.store_id
         ${whereSql}
         ORDER BY a.event_timestamp_utc DESC, a.received_at_utc DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        listParams
      );

      res.json({
        activities: rowsRes.rows.map(serializeActivityRow),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          hasNextPage: offset + rowsRes.rows.length < total,
          hasPrevPage: page > 1,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT a.*, s.store_name, s.shop_domain
         FROM activities a
         JOIN stores s ON s.id = a.store_id
         WHERE a.id = $1`,
        [req.params.id]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ error: 'ACTIVITY_NOT_FOUND', message: 'Activity not found' });
      }
      const serialized = serializeActivityRow(result.rows[0]);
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
