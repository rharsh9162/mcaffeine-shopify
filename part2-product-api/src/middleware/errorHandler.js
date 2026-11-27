import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(err, req, res, _next) {
  const statusCode = Number(err.statusCode) || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';

  logger.error('Request failed', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    code,
    message: err.message,
  });

  res.status(statusCode).json({
    error: code,
    message: err.message || 'An unexpected error occurred',
    ...(err.details ? { details: err.details } : {}),
  });
}
