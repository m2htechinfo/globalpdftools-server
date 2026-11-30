import { Router } from 'express';
import express from 'express';
import { getSettings, aiConfigured } from '../services/settings.js';
import { query, dbAvailable } from '../database/db.js';
import { detectEngines } from '../services/engines.js';

const r = Router();

r.get('/health', async (_req, res) => {
  let db = 'not configured';
  if (dbAvailable()) { try { await query('SELECT 1'); db = 'ok'; } catch { db = 'error'; } }
  res.json({ status: 'ok', db, engines: detectEngines(), ai: aiConfigured() });
});

r.get('/public/config', async (_req, res, next) => {
  try {
    const s = await getSettings();
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ siteName: s.siteName, brand: s.brand, logoUrl: s.logoUrl, disabledTools: s.disabledTools, maintenance: s.maintenance,
      maintenanceMessage: s.maintenanceMessage, defaultLang: s.defaultLang, aiConfigured: aiConfigured(),
      contact: { email: s.contactEmail, phone: s.contactPhone, address: s.contactAddress } });
  } catch (e) { next(e); }
});

/** Anonymous usage counter: tool id + date only. */
r.post('/public/usage', express.text({ type: '*/*', limit: '1kb' }), async (req, res) => {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
    const id = String(body?.toolId || '');
    const s = await getSettings();
    if (/^[a-z0-9-]{1,40}$/.test(id) && dbAvailable() && s.usageTracking) {
      await query(`INSERT INTO tool_usage (tool_id, day, count) VALUES ($1, CURRENT_DATE, 1)
        ON CONFLICT (tool_id, day) DO UPDATE SET count = tool_usage.count + 1`, [id]);
    }
  } catch { /* ignore */ }
  res.sendStatus(204);
});

r.get('/sitemap.xml', async (req, res) => {
  const s = await getSettings();
  const base = (s.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const { TOOL_IDS, CATEGORY_IDS } = await import('../utils/toolIds.js');
  const urls = ['/', '/about', '/privacy', '/terms', '/contact', ...CATEGORY_IDS.map((c) => `/category/${c}`), ...TOOL_IDS.filter((t) => !s.disabledTools.includes(t)).map((t) => `/tools/${t}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>`);
});

export default r;
