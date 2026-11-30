import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const COOKIE = 'gpt_admin';
export function signSession(admin) {
  return jwt.sign({ sub: admin.id, email: admin.email }, config.jwtSecret, { expiresIn: '8h', algorithm: 'HS256' });
}
export const cookieOpts = () => ({ httpOnly: true, secure: config.env === 'production', sameSite: 'strict', path: '/api/admin', maxAge: 8 * 3600 * 1000 });

/** Requires a valid session cookie + the custom header (blocks cross-site form/CSRF requests). */
export function requireAdmin(req, res, next) {
  if (req.get('X-Requested-With') !== 'gpt-admin') return res.status(403).json({ error: 'Forbidden' });
  if (!config.jwtSecret) return res.status(503).json({ error: 'Admin is not configured (JWT_SECRET missing).' });
  try { req.admin = jwt.verify(req.cookies?.[COOKIE] || '', config.jwtSecret, { algorithms: ['HS256'] }); next(); }
  catch { res.status(401).json({ error: 'Not signed in.' }); }
}
