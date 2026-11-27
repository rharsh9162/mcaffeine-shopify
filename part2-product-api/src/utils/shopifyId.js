/**
 * Normalizes numeric IDs or Shopify Global IDs (gid://shopify/<Resource>/<id>)
 * into a canonical GID string.
 */
export function toShopifyGid(resourceType, idOrGid) {
  if (!idOrGid) return '';
  const str = String(idOrGid).trim();
  const prefix = `gid://shopify/${resourceType}/`;
  if (str.startsWith('gid://shopify/')) {
    return str;
  }
  if (/^\d+$/.test(str)) {
    return `${prefix}${str}`;
  }
  return str;
}

export function extractNumericId(gid) {
  if (!gid) return '';
  const match = String(gid).match(/\/(\d+)$/);
  return match ? match[1] : String(gid);
}
