const SENSITIVE_KEYS = new Set([
  'accesstoken',
  'x-shopify-access-token',
  'authorization',
  'webhooksecret',
  'clientsecret',
  'client_secret',
  'secret',
  'token',
  'password',
  'email',
  'phone',
]);

/**
 * Recursively redacts sensitive credentials and unnecessary personal data from log metadata.
 */
export function redactSensitive(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (typeof value !== 'object') {
    if (typeof value === 'string' && /^(shpat_|shpss_|lda_)/.test(value)) {
      return '[REDACTED_TOKEN]';
    }
    return value;
  }

  const sanitized = {};
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = redactSensitive(val);
    }
  }
  return sanitized;
}

export const logger = {
  info(message, meta = {}) {
    console.log(
      JSON.stringify({
        level: 'info',
        timestamp: new Date().toISOString(),
        message,
        ...redactSensitive(meta),
      })
    );
  },
  warn(message, meta = {}) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        timestamp: new Date().toISOString(),
        message,
        ...redactSensitive(meta),
      })
    );
  },
  error(message, meta = {}) {
    console.error(
      JSON.stringify({
        level: 'error',
        timestamp: new Date().toISOString(),
        message,
        ...redactSensitive(meta),
      })
    );
  },
};
