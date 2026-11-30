import { Router } from 'express';
import express from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query } from '../database/db.js';
import { config } from '../config.js';
import { signSession, cookieOpts, COOKIE, requireAdmin } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/security.js';
import { getSettings, updateSettings, aiConfigured } from '../services/settings.js';

const r = Router();
r.use(express.json({ limit: '100kb' }));

const Login = z.object({ email: z.string().email().max(120), password: z.string().min(1).max(200) });
// Constant-time-ish: always run bcrypt even if the user doesn't exist.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 12);

r.post('/login', loginLimiter, async (req, res, next) => {
  try {
    if (req.get('X-Requested-With') !== 'gpt-admin') return res.status(403).json({ error: 'Forbidden' });
    if (!config.jwtSecret) return res.status(503).json({ error: 'Admin is not configured (JWT_SECRET missing).' });
    const { email, password } = Login.parse(req.body);
    const { rows } = await query('SELECT * FROM admins WHERE lower(email) = lower($1)', [email]);
    const a = rows[0];
    if (a?.locked_until && new Date(a.locked_until) > new Date()) { await bcrypt.compare(password, DUMMY_HASH); return res.status(423).json({ error: 'Account temporarily locked. Try again later.' }); }
    const ok = await bcrypt.compare(password, a?.password_hash || DUMMY_HASH);
    if (!a || !ok) {
      if (a) await query(`UPDATE admins SET failed_attempts = failed_attempts + 1,
        locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '15 minutes' ELSE NULL END WHERE id = $1`, [a.id]);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    await query('UPDATE admins SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [a.id]);
    res.cookie(COOKIE, signSession(a), cookieOpts()).json({ ok: true });
  } catch (e) { next(e); }
});

r.post('/logout', (req, res) => { res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined }).json({ ok: true }); });

r.use(requireAdmin);
r.get('/me', (req, res) => res.json({ email: req.admin.email }));
r.get('/settings', async (_req, res, next) => { try { res.json({ ...(await getSettings()), aiConfigured: aiConfigured() }); } catch (e) { next(e); } });
r.put('/settings', async (req, res, next) => { try { res.json({ ...(await updateSettings(req.body)), aiConfigured: aiConfigured() }); } catch (e) { next(e); } });

r.get('/stats', async (_req, res, next) => {
  try {
    const one = async (sql) => Number((await query(sql)).rows[0]?.n || 0);
    const total = await one('SELECT COALESCE(SUM(count),0) AS n FROM tool_usage');
    const today = await one('SELECT COALESCE(SUM(count),0) AS n FROM tool_usage WHERE day = CURRENT_DATE');
    const month = await one("SELECT COALESCE(SUM(count),0) AS n FROM tool_usage WHERE day >= date_trunc('month', CURRENT_DATE)");
    const serverJobs = await one("SELECT COALESCE(SUM(server_jobs),0) AS n FROM tool_usage WHERE day > CURRENT_DATE - 30");
    const daily = (await query("SELECT day::text AS day, SUM(count)::int AS count FROM tool_usage WHERE day > CURRENT_DATE - 30 GROUP BY day ORDER BY day")).rows;
    const topTools = (await query("SELECT tool_id, SUM(count)::int AS count FROM tool_usage WHERE day >= date_trunc('month', CURRENT_DATE) GROUP BY tool_id ORDER BY count DESC LIMIT 15")).rows;
    res.json({ total, today, month, serverJobs, daily, topTools });
  } catch (e) { next(e); }
});

r.get('/logs', async (_req, res, next) => {
  try {
    const s = await getSettings();
    await query(`DELETE FROM error_logs WHERE created_at < now() - ($1 || ' days')::interval`, [String(s.logRetentionDays)]);
    res.json({ logs: (await query('SELECT id, route, status, message, created_at FROM error_logs ORDER BY id DESC LIMIT 200')).rows });
  } catch (e) { next(e); }
});

/** Logo: any accepted input (PNG/WebP/SVG) is re-encoded to PNG by sharp, so no active SVG content is ever served. */
const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 512 * 1024, files: 1 } }).single('logo');
r.post('/logo', (req, res, next) => logoUpload(req, res, async (err) => {
  try {
    if (err) throw Object.assign(err, { status: 400 });
    if (!req.file) return res.status(400).json({ error: 'No file.' });
    const png = await sharp(req.file.buffer, { density: 300 }).resize(256, 256, { fit: 'inside' }).png().toBuffer().catch(() => null);
    if (!png) return res.status(415).json({ error: 'Logo must be a valid PNG, WebP or SVG image.' });
    const dir = path.resolve(config.uploadsDir); await fs.mkdir(dir, { recursive: true });
    const name = `logo-${crypto.randomBytes(6).toString('hex')}.png`;
    await fs.writeFile(path.join(dir, name), png);
    res.json({ logoUrl: `/uploads/${name}` });
  } catch (e) { next(e); }
}));

export default r;
