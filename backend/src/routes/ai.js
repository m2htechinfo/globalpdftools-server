import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import { runAi } from '../services/ai.js';
import { aiLimiter } from '../middleware/security.js';

const r = Router();
const Body = z.object({ texts: z.array(z.string().max(500_000)).min(1).max(2), question: z.string().max(2000).optional(), targetLanguage: z.string().max(40).optional() });
r.post('/ai/:task', aiLimiter, express.json({ limit: '2mb' }), async (req, res, next) => {
  try { res.json({ answer: await runAi(req.params.task, Body.parse(req.body)) }); } catch (e) { next(e); }
});
export default r;
