import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { createJobDir, removeJobDir, safeJoin } from '../services/tempfiles.js';
import { PROCESSORS, ACCEPT } from '../services/processors.js';
import { detectKind } from '../services/filecheck.js';
import { getSettings } from '../services/settings.js';
import { query, dbAvailable } from '../database/db.js';
import { processLimiter } from '../middleware/security.js';

const r = Router();

/**
 * POST /api/process/:tool  (multipart: file, [password], [level])
 * Flow: private job dir → save as input.<kind> → validate magic bytes → process → stream result → ALWAYS delete dir.
 */
r.post('/process/:tool', processLimiter, async (req, res, next) => {
  const tool = req.params.tool;
  const proc = PROCESSORS[tool];
  if (!proc) return res.status(404).json({ error: 'Unknown tool.' });
  const s = await getSettings();
  if (s.maintenance) return res.status(503).json({ error: 'Server tools are paused for maintenance.' });
  if (s.disabledTools.includes(tool)) return res.status(403).json({ error: 'This tool is disabled.' });

  const dir = await createJobDir();
  let cleaned = false;
  const cleanup = async () => { if (!cleaned) { cleaned = true; await removeJobDir(dir); } };
  res.on('close', cleanup); // also covers client aborts

  try {
    const upload = multer({
      storage: multer.diskStorage({ destination: dir, filename: (_q, _f, cb) => cb(null, 'upload.bin') }),
      limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1, fields: 4, fieldSize: 1024 }
    }).single('file');
    await new Promise((ok, bad) => upload(req, res, (e) => (e ? bad(e) : ok())));
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

    const kind = await detectKind(req.file.path, req.file.originalname);
    if (!ACCEPT[tool].includes(kind)) return res.status(415).json({ error: `This file type is not accepted for ${tool}.` });
    const input = safeJoin(dir, `input.${kind}`);
    await fs.rename(req.file.path, input);

    const result = await proc(dir, input, { password: req.body?.password, level: req.body?.level });
    if (dbAvailable() && s.usageTracking) query(`INSERT INTO tool_usage (tool_id, day, count, server_jobs) VALUES ($1, CURRENT_DATE, 0, 1)
      ON CONFLICT (tool_id, day) DO UPDATE SET server_jobs = tool_usage.server_jobs + 1`, [tool]).catch(() => {});

    res.set('Cache-Control', 'no-store');
    if (result.json) return res.json(result.json);
    const stat = await fs.stat(result.path).catch(() => null);
    if (!stat || stat.size === 0) throw Object.assign(new Error('Conversion produced no output.'), { status: 422 });
    res.type(result.mime);
    res.sendFile(path.relative(dir, result.path), { root: dir, dotfiles: 'deny' }, (e) => { cleanup(); if (e && !res.headersSent) next(e); });
  } catch (e) {
    await cleanup();
    next(e);
  }
});

export default r;
