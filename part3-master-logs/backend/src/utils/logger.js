const REDACT_KEYS = new Set([
  'accesstoken',
  'encryptedtoken',
  'encryptionkey',
  'webhooksecret',
  'secret',
  'token',
  'password',
  'x-shopify-access-token',
  'authorization',
]);

export function redact(val) {
  if (val === null || val === undefined) return val;
  if (Array.isArray(val)) return val.map(redact);
  if (typeof val !== 'object') {
    if (typeof val === 'string' && val.startsWith('shpat_')) return '[REDACTED_TOKEN]';
    return val;
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(v);
  }
  return out;
}

export const logger = {
  info(msg, meta = {}) {
    console.log(JSON.stringify({ level: 'info', ts: new Date().toISOString(), msg, ...redact(meta) }));
  },
  warn(msg, meta = {}) {
    console.warn(JSON.stringify({ level: 'warn', ts: new Date().toISOString(), msg, ...redact(meta) }));
  },
  error(msg, meta = {}) {
    console.error(JSON.stringify({ level: 'error', ts: new Date().toISOString(), msg, ...redact(meta) }));
  },
};
