import { query, dbAvailable } from '../database/db.js';
import { ZodError } from 'zod';

export function notFound(req, res) { res.status(404).json({ error: 'Not found' }); }

/** Never leak stack traces or file paths to clients. */
export function errorHandler(err, req, res, _next) {
  let status = err.status || err.statusCode || 500;
  // Errors raised deliberately by our code carry a .status and a user-safe message; anything else is masked.
  let message = err.expose || err.status ? err.message : 'Internal server error.';
  if (err instanceof ZodError) { status = 400; message = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '); }
  if (err.code === 'LIMIT_FILE_SIZE') { status = 413; message = 'File is too large.'; }
  if (status >= 500 || status === 501 || status === 422) {
    const safe = String(err.message || '').replace(/\/[^\s'"]+/g, '[path]').slice(0, 500);
    if (dbAvailable()) query('INSERT INTO error_logs (route, status, message) VALUES ($1,$2,$3)', [req.path.slice(0, 120), status, safe]).catch(() => {});
    if (status >= 500) console.error(`[${req.method} ${req.path}]`, err);
  }
  if (status === 422 || status === 501) message = String(message).replace(/\/[^\s'"]+/g, '[path]');
  res.status(status).json({ error: message });
}
