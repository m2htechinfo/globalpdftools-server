import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';

export const JOB_ROOT = path.resolve(config.tmpDir || path.join(os.tmpdir(), 'gpt-jobs'));
fsSync.mkdirSync(JOB_ROOT, { recursive: true, mode: 0o700 });

/** Create an isolated private directory for one job. Names are random; user file names are never used on disk. */
export async function createJobDir() {
  const dir = path.join(JOB_ROOT, crypto.randomUUID());
  await fs.mkdir(dir, { mode: 0o700 });
  return dir;
}

/** Resolve a child path and refuse anything that escapes the job directory (path traversal guard). */
export function safeJoin(dir, name) {
  const p = path.resolve(dir, name);
  if (!p.startsWith(path.resolve(dir) + path.sep)) throw Object.assign(new Error('Invalid path'), { status: 400 });
  return p;
}

export async function removeJobDir(dir) {
  if (!dir || !path.resolve(dir).startsWith(JOB_ROOT + path.sep)) return;
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}

/** Safety net: delete any job dir older than maxAgeMs (e.g. after a crash). */
export async function sweep(maxAgeMs = 15 * 60 * 1000) {
  let removed = 0;
  for (const name of await fs.readdir(JOB_ROOT).catch(() => [])) {
    const p = path.join(JOB_ROOT, name);
    const st = await fs.stat(p).catch(() => null);
    if (st && Date.now() - st.mtimeMs > maxAgeMs) { await fs.rm(p, { recursive: true, force: true }).catch(() => {}); removed++; }
  }
  return removed;
}
export function startSweeper() { const t = setInterval(() => sweep().catch(() => {}), 5 * 60 * 1000); t.unref(); sweep().catch(() => {}); }
