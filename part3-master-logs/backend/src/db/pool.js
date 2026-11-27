import pg from 'pg';

const { Pool } = pg;

export function createPool(config) {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required to connect to PostgreSQL');
  }

  const isLocal = /localhost|127\.0\.0\.1/.test(config.databaseUrl);
  return new Pool({
    connectionString: config.databaseUrl,
    ssl: !isLocal && config.pgSsl ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
}
