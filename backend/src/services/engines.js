import { spawn, spawnSync } from 'node:child_process';
import { config } from '../config.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HELPER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../helpers/convert.py');

/** Run a binary with args array (never a shell string → no injection), with timeout and output cap. */
export function run(bin, args, { cwd, timeoutSec = config.jobTimeoutSec, env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    const cap = (s, d) => (s.length > 20000 ? s : s + d);
    child.stdout.on('data', (d) => (out = cap(out, d.toString())));
    child.stderr.on('data', (d) => (err = cap(err, d.toString())));
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(Object.assign(new Error('Processing timed out.'), { status: 504 })); }, timeoutSec * 1000);
    child.on('error', (e) => { clearTimeout(timer); reject(Object.assign(new Error(e.code === 'ENOENT' ? `${path.basename(bin)} is not installed on the server.` : e.message), { status: 501 })); });
    child.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve({ out, err }) : reject(Object.assign(new Error(err.trim().split('\n').slice(-3).join(' ') || `Exited with code ${code}`), { status: 422, code })); });
  });
}

const has = (bin, args = ['--version']) => { try { return spawnSync(bin, args, { timeout: 15000 }).status === 0; } catch { return false; } };
const py = (mod) => { try { return spawnSync(config.pythonBin, ['-c', `import ${mod}`], { timeout: 15000 }).status === 0; } catch { return false; } };

let cached = null;
export function detectEngines(force = false) {
  if (cached && !force) return cached;
  cached = {
    libreoffice: has(config.sofficeBin), qpdf: has(config.qpdfBin), ghostscript: has(config.gsBin),
    pdf2docx: py('pdf2docx'), pdfplumber: py('pdfplumber') && py('openpyxl'), pptx: py('pptx') && py('fitz'), pyhanko: py('pyhanko')
  };
  return cached;
}
