function normalizeValue(val) {
  if (val === undefined) return null;
  return val;
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Extracts clean, comparable audit fields from raw Shopify/CI payloads.
 * Avoids noisy internal fields (e.g., admin_graphql_api_id, updated_at).
 */
export function extractComparableSnapshot(resourceType, payload) {
  if (!payload || typeof payload !== 'object') return null;

  switch (resourceType) {
    case 'product':
      return {
        title: payload.title ?? null,
        status: payload.status ?? null,
        vendor: payload.vendor ?? null,
        product_type: payload.product_type ?? null,
        tags: payload.tags ?? null,
        variants: Array.isArray(payload.variants)
          ? payload.variants.map((v) => ({
              id: v.id,
              title: v.title,
              sku: v.sku ?? null,
              price: v.price ?? null,
              compare_at_price: v.compare_at_price ?? null,
              inventory_quantity: v.inventory_quantity ?? null,
            }))
          : [],
      };

    case 'collection':
      return {
        title: payload.title ?? null,
        handle: payload.handle ?? null,
        body_html: payload.body_html ?? null,
        sort_order: payload.sort_order ?? null,
        published_scope: payload.published_scope ?? null,
        rules: payload.rules ?? null,
      };

    case 'discount':
      return {
        title: payload.title ?? null,
        status: payload.status ?? null,
        starts_at: payload.starts_at ?? null,
        ends_at: payload.ends_at ?? null,
        summary: payload.summary ?? null,
      };

    case 'theme':
      return {
        name: payload.name ?? null,
        role: payload.role ?? null,
        theme_store_id: payload.theme_store_id ?? null,
        commit_sha: payload.commit_sha ?? null,
        branch: payload.branch ?? null,
      };

    default:
      return {
        title: payload.title ?? payload.name ?? null,
        status: payload.status ?? null,
      };
  }
}

/**
 * Computes field-level before/after diffs against the last stored snapshot.
 * Never fabricates "before" values when no prior baseline exists.
 */
export function computeSnapshotDiff(action, prevSnapshot, nextSnapshot) {
  if (action === 'deleted') {
    if (!prevSnapshot) {
      return {
        changedFields: [],
        previousValues: null,
        updatedValues: null,
        diffStatus: 'unavailable',
      };
    }
    return {
      changedFields: Object.keys(prevSnapshot),
      previousValues: prevSnapshot,
      updatedValues: null,
      diffStatus: 'available',
    };
  }

  if (!nextSnapshot) {
    return {
      changedFields: [],
      previousValues: prevSnapshot ?? null,
      updatedValues: null,
      diffStatus: 'unavailable',
    };
  }

  if (!prevSnapshot) {
    return {
      changedFields: [],
      previousValues: null,
      updatedValues: nextSnapshot,
      diffStatus: 'first_seen_baseline',
    };
  }

  const allKeys = new Set([...Object.keys(prevSnapshot), ...Object.keys(nextSnapshot)]);
  const changedFields = [];
  const previousValues = {};
  const updatedValues = {};

  for (const key of allKeys) {
    const before = normalizeValue(prevSnapshot[key]);
    const after = normalizeValue(nextSnapshot[key]);
    if (!deepEqual(before, after)) {
      changedFields.push(key);
      previousValues[key] = before;
      updatedValues[key] = after;
    }
  }

  return {
    changedFields,
    previousValues,
    updatedValues,
    diffStatus: 'available',
  };
}
