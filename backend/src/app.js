import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { securityHeaders, cors, apiLimiter } from './middleware/security.js';
import { errorHandler, notFound } from './middleware/errors.js';
import publicRoutes from './routes/public.js';
import processRoutes from './routes/process.js';
import aiRoutes from './routes/ai.js';
import adminRoutes from './routes/admin.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(cookieParser());
  app.use('/api', cors, apiLimiter);
  app.use('/api', publicRoutes);
  app.use('/api', processRoutes);
  app.use('/api', aiRoutes);
  app.use('/api/admin', adminRoutes);
  app.get('/sitemap.xml', (req, res, next) => { req.url = '/sitemap.xml'; publicRoutes(req, res, next); });
  app.use('/api', notFound);

  // Admin-uploaded logos only. Never user documents.
  app.use('/uploads', express.static(path.resolve(config.uploadsDir), { dotfiles: 'deny', index: false, setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));

  // Serve the built frontend (SPA) when present.
  const dist = process.env.FRONTEND_DIST || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (/sw\.js$|index\.html$/.test(p)) res.set('Cache-Control', 'no-cache'); else if (/\/assets\//.test(p)) res.set('Cache-Control', 'public, max-age=31536000, immutable'); } }));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
