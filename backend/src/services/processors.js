import fs from 'node:fs/promises';
import { run, HELPER, detectEngines } from './engines.js';
import { safeJoin } from './tempfiles.js';
import { config } from '../config.js';

const fail = (msg, status = 501) => Object.assign(new Error(msg), { status });
const need = (engine, label) => { if (!detectEngines()[engine]) throw fail(`${label} is not installed on this server, so this conversion is unavailable. See docs/DEPLOYMENT.md.`); };

async function soffice(dir, input, target, filter) {
  need('libreoffice', 'LibreOffice');
  const args = ['--headless', '--norestore', '--nolockcheck', `-env:UserInstallation=file://${dir}/lo-profile`];
  if (filter) args.push(`--infilter=${filter}`);
  args.push('--convert-to', target, '--outdir', dir, input);
  await run(config.sofficeBin, args, { cwd: dir });
}

/** Each processor gets a private job dir and the safe input path; returns { path, mime } or { json }. */
export const PROCESSORS = {
  'word-to-pdf': async (dir, input) => { await soffice(dir, input, 'pdf'); return { path: safeJoin(dir, 'input.pdf'), mime: 'application/pdf' }; },
  'excel-to-pdf': async (dir, input) => { await soffice(dir, input, 'pdf'); return { path: safeJoin(dir, 'input.pdf'), mime: 'application/pdf' }; },
  'powerpoint-to-pdf': async (dir, input) => { await soffice(dir, input, 'pdf'); return { path: safeJoin(dir, 'input.pdf'), mime: 'application/pdf' }; },
  'html-to-pdf': async (dir, input) => {
    // Remote resources are not fetched (LibreOffice offline import); scripts are not executed.
    await soffice(dir, input, 'pdf:writer_pdf_Export', 'HTML (StarWriter)'); return { path: safeJoin(dir, 'input.pdf'), mime: 'application/pdf' };
  },
  'pdf-to-word': async (dir, input) => {
    need('pdf2docx', 'pdf2docx (Python)');
    const out = safeJoin(dir, 'out.docx'); await run(config.pythonBin, [HELPER, 'pdf2docx', input, out], { cwd: dir });
    return { path: out, mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  },
  'pdf-to-excel': async (dir, input) => {
    need('pdfplumber', 'pdfplumber + openpyxl (Python)');
    const out = safeJoin(dir, 'out.xlsx'); await run(config.pythonBin, [HELPER, 'pdf2xlsx', input, out], { cwd: dir });
    return { path: out, mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  },
  'pdf-to-powerpoint': async (dir, input) => {
    need('pptx', 'python-pptx + PyMuPDF (Python)');
    const out = safeJoin(dir, 'out.pptx'); await run(config.pythonBin, [HELPER, 'pdf2pptx', input, out], { cwd: dir });
    return { path: out, mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
  },
  'pdf-to-pdfa': async (dir, input) => {
    need('ghostscript', 'Ghostscript');
    const out = safeJoin(dir, 'out.pdf');
    await run(config.gsBin, ['-dSAFER', '-dBATCH', '-dNOPAUSE', '-dNOOUTERSAVE', '-dPDFA=2', '-dPDFACompatibilityPolicy=1', '-sColorConversionStrategy=RGB', '-sDEVICE=pdfwrite', `-sOutputFile=${out}`, input], { cwd: dir });
    return { path: out, mime: 'application/pdf' };
  },
  'protect-pdf': async (dir, input, { password }) => {
    need('qpdf', 'qpdf');
    if (!password || password.length < 4 || password.length > 128) throw fail('Password must be 4–128 characters.', 400);
    const out = safeJoin(dir, 'out.pdf');
    // Passwords are passed via an @file so they never appear in the process list.
    const argfile = safeJoin(dir, 'args.txt');
    await fs.writeFile(argfile, ['--encrypt', password, password, '256', '--', input, out].join('\n'), { mode: 0o600 });
    await run(config.qpdfBin, [`@${argfile}`], { cwd: dir });
    return { path: out, mime: 'application/pdf' };
  },
  'unlock-pdf': async (dir, input, { password }) => {
    need('qpdf', 'qpdf');
    const out = safeJoin(dir, 'out.pdf'); const argfile = safeJoin(dir, 'args.txt');
    await fs.writeFile(argfile, [`--password=${password || ''}`, '--decrypt', input, out].join('\n'), { mode: 0o600 });
    try { await run(config.qpdfBin, [`@${argfile}`], { cwd: dir }); }
    catch (e) { if (/invalid password/i.test(e.message)) throw fail('Incorrect password.', 400); if (e.code === 3) return { path: out, mime: 'application/pdf' }; throw e; }
    return { path: out, mime: 'application/pdf' };
  },
  'verify-signature': async (dir, input) => {
    need('pyhanko', 'pyHanko (Python)');
    const { out } = await run(config.pythonBin, [HELPER, 'verify', input], { cwd: dir });
    return { json: JSON.parse(out) };
  },
  // Server-side heavy compression fallback (optional; browser compression is the default)
  'compress-pdf': async (dir, input, { level }) => {
    need('ghostscript', 'Ghostscript');
    const out = safeJoin(dir, 'out.pdf');
    const setting = { screen: '/screen', ebook: '/ebook', printer: '/printer' }[level] || '/ebook';
    await run(config.gsBin, ['-dSAFER', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.5', `-dPDFSETTINGS=${setting}`, `-sOutputFile=${out}`, input], { cwd: dir });
    return { path: out, mime: 'application/pdf' };
  }
};

/** Accepted kinds per tool (validated by magic bytes, not by the client's claim). */
export const ACCEPT = {
  'word-to-pdf': ['doc', 'docx', 'odt', 'rtf'], 'excel-to-pdf': ['xls', 'xlsx', 'ods', 'csv'], 'powerpoint-to-pdf': ['ppt', 'pptx', 'odp'],
  'html-to-pdf': ['html'], 'pdf-to-word': ['pdf'], 'pdf-to-excel': ['pdf'], 'pdf-to-powerpoint': ['pdf'], 'pdf-to-pdfa': ['pdf'],
  'protect-pdf': ['pdf'], 'unlock-pdf': ['pdf'], 'verify-signature': ['pdf'], 'compress-pdf': ['pdf']
};
