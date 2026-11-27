const TOPIC_MAP = {
  'products/create': { category: 'products', resourceType: 'product', action: 'created' },
  'products/update': { category: 'products', resourceType: 'product', action: 'updated' },
  'products/delete': { category: 'products', resourceType: 'product', action: 'deleted' },
  'collections/create': { category: 'collections', resourceType: 'collection', action: 'created' },
  'collections/update': { category: 'collections', resourceType: 'collection', action: 'updated' },
  'collections/delete': { category: 'collections', resourceType: 'collection', action: 'deleted' },
  'discounts/create': { category: 'discounts', resourceType: 'discount', action: 'created' },
  'discounts/update': { category: 'discounts', resourceType: 'discount', action: 'updated' },
  'discounts/delete': { category: 'discounts', resourceType: 'discount', action: 'deleted' },
  'themes/create': { category: 'themes', resourceType: 'theme', action: 'created' },
  'themes/update': { category: 'themes', resourceType: 'theme', action: 'updated' },
  'themes/publish': { category: 'themes', resourceType: 'theme', action: 'published' },
  'themes/delete': { category: 'themes', resourceType: 'theme', action: 'deleted' },
  'pages/create': { category: 'pages', resourceType: 'page', action: 'created' },
  'pages/update': { category: 'pages', resourceType: 'page', action: 'updated' },
  'pages/delete': { category: 'pages', resourceType: 'page', action: 'deleted' },
  'ci/deploy': { category: 'themes', resourceType: 'theme', action: 'deployed' },
};

function parseDiscountId(payload) {
  if (payload.id) return String(payload.id);
  if (payload.admin_graphql_api_id) return String(payload.admin_graphql_api_id);
  return String(payload.title || 'unknown');
}

export function normalizeEvent({ topic, source, deliveryId, payload, receivedAtUtc }) {
  const normalizedTopic = String(topic || '').toLowerCase();
  const mapping = TOPIC_MAP[normalizedTopic] || {
    category: normalizedTopic.split('/')[0] || 'other',
    resourceType: normalizedTopic.split('/')[0]?.replace(/s$/, '') || 'resource',
    action: normalizedTopic.split('/')[1] || 'updated',
  };

  let resourceId = 'unknown';
  let resourceName = 'Unnamed resource';

  if (mapping.resourceType === 'discount') {
    resourceId = parseDiscountId(payload);
    resourceName = payload.title || resourceId;
  } else if (mapping.resourceType === 'theme') {
    resourceId = String(payload.id ?? payload.theme_id ?? payload.commit_sha ?? 'theme');
    resourceName = payload.name || payload.theme_name || `Theme ${resourceId}`;
  } else {
    resourceId = String(payload.id ?? payload.admin_graphql_api_id ?? 'unknown');
    resourceName = payload.title || payload.name || payload.handle || `${mapping.resourceType} #${resourceId}`;
  }

  let description = `${mapping.resourceType} "${resourceName}" ${mapping.action}`;
  if (normalizedTopic === 'ci/deploy') {
    const branch = payload.branch || 'main';
    const sha = String(payload.commit_sha || '').slice(0, 7) || 'unknown';
    description = `Deployed theme "${resourceName}" from branch ${branch} (${sha})`;
  } else if (normalizedTopic === 'themes/publish') {
    description = `Published theme "${resourceName}" to live storefront`;
  }

  const eventTimestampRaw =
    payload.updated_at ||
    payload.created_at ||
    payload.deployed_at ||
    receivedAtUtc ||
    new Date().toISOString();

  const parsedDate = new Date(eventTimestampRaw);
  const eventTimestampUtc = Number.isNaN(parsedDate.getTime())
    ? new Date(receivedAtUtc || Date.now()).toISOString()
    : parsedDate.toISOString();

  return {
    sourceEventId: deliveryId,
    category: mapping.category,
    resourceType: mapping.resourceType,
    resourceId,
    resourceName,
    action: mapping.action,
    description,
    source: source || 'shopify_webhook',
    eventTimestampUtc,
  };
}
