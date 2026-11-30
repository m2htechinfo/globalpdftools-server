import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", "'wasm-unsafe-eval'", 'blob:', 'https://cdn.jsdelivr.net'],
      'worker-src': ["'self'", 'blob:'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'connect-src': ["'self'", 'blob:', 'data:', 'https://cdn.jsdelivr.net', 'https://tessdata.projectnaptha.com'],
      'frame-src': ["'self'", 'blob:'],
      'object-src': ["'none'"], 'frame-ancestors': ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  hsts: config.env === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false
});

export function cors(req, res, next) {
  const origin = req.headers.origin;
  if (origin && config.corsOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
}

const limiter = (windowMs, limit, message) => rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message } });
export const apiLimiter = limiter(60_000, 120, 'Too many requests. Please slow down.');
export const processLimiter = limiter(10 * 60_000, 40, 'Too many conversions from your network. Try again in a few minutes.');
export const loginLimiter = limiter(15 * 60_000, 10, 'Too many login attempts. Try again later.');
export const aiLimiter = limiter(60 * 60_000, 30, 'AI usage limit reached for now.');
