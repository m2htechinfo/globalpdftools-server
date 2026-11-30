import { useEffect, useState } from 'react';
import * as P from '../lib/pdf';
import { readBytes, baseName, fmtSize, type OutFile } from '../lib/files';
import { openPdf, renderPage, canvasToBytes } from '../lib/render';
import { rasterizePdf, compressToTarget } from '../lib/rasterize';
import { toEmbeddable } from '../lib/image';
import { API_BASE } from '../lib/config';
import { Dropzone, FileList, useJob, JobStatus, Field, inputCls, Select, PrimaryButton, ResetButton } from '../components/ToolKit';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';
import { ShieldAlert } from 'lucide-react';

export function PdfToImageTool({ tool }: { tool: ToolDef }) {
  const [file, setFile] = useState<File | null>(null); const job = useJob(); const { t } = useApp();
  const png = tool.id === 'pdf-to-png';
  const [dpi, setDpi] = useState('150'); const [q, setQ] = useState(90);
  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); job.reset(); }} /></div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Resolution"><Select value={dpi} onChange={setDpi} options={[['72', '72 dpi (screen)'], ['150', '150 dpi (standard)'], ['200', '200 dpi'], ['300', '300 dpi (print)']]} /></Field>
        {!png && <Field label={`JPG quality ${q}%`}><input type="range" min={30} max={100} value={q} onChange={(e) => setQ(+e.target.value)} className="w-full" /></Field>}
      </div>
      <PrimaryButton disabled={job.busy} onClick={() => job.run(async ({ progress, signal }) => {
        const doc = await openPdf(await readBytes(file)); const out: OutFile[] = [];
        try {
          for (let i = 1; i <= doc.numPages; i++) {
            if (signal.aborted) break;
            const c = await renderPage(doc, i, +dpi / 72);
            const mime = png ? 'image/png' : 'image/jpeg';
            out.push({ name: `${baseName(file.name)}-page-${String(i).padStart(3, '0')}.${png ? 'png' : 'jpg'}`, bytes: await canvasToBytes(c, mime, q / 100), mime });
            c.width = c.height = 0; progress(i / doc.numPages, `Page ${i} of ${doc.numPages}`);
          }
        } finally { await doc.destroy(); }
        return out;
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}

export function ImagesToPdfTool({ tool, frontBack }: { tool: ToolDef; frontBack?: boolean }) {
  const [files, setFiles] = useState<File[]>([]); const job = useJob(); const { t } = useApp();
  const [size, setSize] = useState('A4'); const [margin, setMargin] = useState('20');
  return (
    <div className="space-y-5">
      <Dropzone accept={tool.accept} multiple compact={files.length > 0} onFiles={(f) => setFiles([...files, ...f])} />
      {files.length > 0 && <>
        <FileList files={files} setFiles={setFiles} sortable />
        {frontBack && <div className="flex flex-wrap gap-2 text-sm">
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => {
            // If user picked all fronts then all backs, interleave: F1,B1,F2,B2…
            const h = Math.ceil(files.length / 2); const n: File[] = [];
            for (let i = 0; i < h; i++) { n.push(files[i]); if (files[h + i]) n.push(files[h + i]); } setFiles(n);
          }}>Interleave fronts & backs</button>
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => setFiles([...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))}>Sort by name</button>
        </div>}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Page size"><Select value={size} onChange={setSize} options={[['A4', 'A4'], ['Legal', 'Legal'], ['Letter', 'Letter'], ['image', 'Same as image']]} /></Field>
          {size !== 'image' && <Field label="Margin"><Select value={margin} onChange={setMargin} options={[['0', 'None'], ['20', 'Small'], ['40', 'Large']]} /></Field>}
        </div>
      </>}
      <PrimaryButton disabled={!files.length || job.busy} onClick={() => job.run(async ({ progress }) => {
        const imgs = [], pdfs: Uint8Array[] = [];
        // Scan-to-PDF also accepts PDFs: images become pages, PDFs are appended in order.
        const parts: Uint8Array[] = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
            if (imgs.length) { parts.push(await P.imagesToPdf(imgs.splice(0), size, +margin)); }
            parts.push(await readBytes(f)); pdfs.push(parts[parts.length - 1]);
          } else imgs.push(await toEmbeddable(f));
          progress((i + 1) / (files.length + 1), 'Reading images');
        }
        if (imgs.length) parts.push(await P.imagesToPdf(imgs, size, +margin));
        const out = parts.length === 1 ? parts[0] : await P.merge(parts);
        return [{ name: files.length === 1 ? `${baseName(files[0].name)}.pdf` : 'images.pdf', bytes: out, mime: 'application/pdf' }];
      })}>{t('process')} ({files.length})</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}

export function CompressTool({ tool, targetDefault }: { tool: ToolDef; targetDefault?: boolean }) {
  const [file, setFile] = useState<File | null>(null); const job = useJob(); const { t } = useApp();
  const [mode, setMode] = useState<'basic' | 'strong' | 'custom' | 'target'>(targetDefault ? 'target' : 'strong');
  const [dpi, setDpi] = useState(110); const [q, setQ] = useState(55); const [gray, setGray] = useState(false); const [kb, setKb] = useState(200);
  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); job.reset(); }} /></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([['basic', 'Basic', 'Lossless, keeps text'], ['strong', 'Strong', 'Smallest, pages become images'], ['custom', 'Custom', 'Choose DPI & quality'], ['target', 'Target size', 'Fit under a KB limit']] as const).map(([v, l, d]) => (
          <button key={v} onClick={() => setMode(v)} className={`rounded-xl border-2 p-3 text-left ${mode === v ? 'border-brand bg-brand-50 dark:bg-slate-900' : 'border-slate-200 dark:border-slate-800'}`}><b className="block">{l}</b><span className="text-xs text-slate-500">{d}</span></button>
        ))}
      </div>
      {mode !== 'basic' && <p className="text-xs text-amber-700 dark:text-amber-400 flex gap-1"><ShieldAlert size={14} />Strong, custom and target modes convert pages to images. Text will no longer be selectable (run OCR afterwards if needed).</p>}
      {mode === 'custom' && <div className="grid sm:grid-cols-3 gap-4">
        <Field label={`DPI ${dpi}`}><input type="range" min={50} max={300} step={10} value={dpi} onChange={(e) => setDpi(+e.target.value)} className="w-full" /></Field>
        <Field label={`Quality ${q}%`}><input type="range" min={10} max={95} value={q} onChange={(e) => setQ(+e.target.value)} className="w-full" /></Field>
        <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={gray} onChange={(e) => setGray(e.target.checked)} />Grayscale</label>
      </div>}
      {mode === 'target' && <Field label="Maximum size (KB)" hint="Common portal limits: 100, 200, 300, 500 KB, 1 MB"><input type="number" min={20} className={inputCls} value={kb} onChange={(e) => setKb(+e.target.value)} /></Field>}
      <PrimaryButton disabled={job.busy} onClick={() => job.run(async ({ progress }) => {
        const b = await readBytes(file); const n = `${baseName(file.name)}-compressed.pdf`;
        let out: Uint8Array;
        if (mode === 'basic') {
          out = await P.optimise(b);
          if (out.byteLength >= b.byteLength) throw new P.ToolError('This PDF is already well optimised; lossless compression could not make it smaller. Try Strong mode.');
        } else if (mode === 'strong') out = await rasterizePdf(b, 96, 0.5, { progress });
        else if (mode === 'custom') out = await rasterizePdf(b, dpi, q / 100, { progress, grayscale: gray });
        else out = (await compressToTarget(b, kb * 1024, progress)).bytes;
        return [{ name: n, bytes: out, mime: 'application/pdf' }];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} original={file.size} />
    </div>
  );
}

/* ---------- Server-backed tools (LibreOffice, qpdf, Ghostscript, pyHanko) ---------- */
const SERVER_OUT: Record<string, [string, string]> = {
  'pdf-to-word': ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  'pdf-to-excel': ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  'pdf-to-powerpoint': ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
};

export function ServerTool({ tool, serverAvailable }: { tool: ToolDef; serverAvailable: boolean }) {
  const [file, setFile] = useState<File | null>(null); const job = useJob(); const { t } = useApp();
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [health, setHealth] = useState<Record<string, boolean> | null>(null);
  useEffect(() => { if (serverAvailable) fetch(`${API_BASE}/health`).then((r) => r.json()).then((h) => setHealth(h.engines)).catch(() => setHealth(null)); }, [serverAvailable]);
  const needPw = tool.id === 'protect-pdf' || tool.id === 'unlock-pdf';
  if (!serverAvailable) return <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-300" role="alert">{t('serverDown')}</div>;
  return (
    <div className="space-y-5">
      <p className="text-sm rounded-xl bg-brand-50 dark:bg-slate-900 p-3 flex gap-2"><ShieldAlert size={16} className="text-brand shrink-0 mt-0.5" />{t('serverNotice')}</p>
      {health && Object.values(health).some((v) => !v) && <p className="text-xs text-slate-500">Server engines: {Object.entries(health).map(([k, v]) => `${k} ${v ? '✓' : '✗'}`).join(' · ')}</p>}
      {!file ? <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} /> : <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); job.reset(); }} /></div>}
      {needPw && file && <div className="grid sm:grid-cols-2 gap-4">
        <Field label={tool.id === 'protect-pdf' ? 'New password' : 'Current password'}><input type="password" autoComplete="new-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {tool.id === 'protect-pdf' && <Field label="Confirm password"><input type="password" autoComplete="new-password" className={inputCls} value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>}
      </div>}
      {tool.id === 'unlock-pdf' && <p className="text-xs text-slate-500">Only unlock documents you own or are authorised to open. The password is never stored.</p>}
      <PrimaryButton disabled={!file || job.busy || (needPw && !pw) || (tool.id === 'protect-pdf' && pw !== pw2)} onClick={() => job.run(async ({ signal, progress }) => {
        const fd = new FormData(); fd.append('file', file!); if (needPw) fd.append('password', pw);
        progress(0.2, 'Uploading securely');
        const r = await fetch(`${API_BASE}/process/${tool.id}`, { method: 'POST', body: fd, signal });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new P.ToolError(j.error || `Server error (${r.status}).`); }
        progress(0.9, 'Downloading result');
        if (tool.id === 'verify-signature') {
          const j = await r.json();
          const txt = new TextEncoder().encode(JSON.stringify(j, null, 2));
          return [{ name: `${baseName(file!.name)}-signature-report.json`, bytes: txt, mime: 'application/json' }];
        }
        const bytes = new Uint8Array(await r.arrayBuffer());
        const [ext, mime] = SERVER_OUT[tool.id] ?? ['pdf', 'application/pdf'];
        return [{ name: `${baseName(file!.name)}${tool.id === 'pdf-to-pdfa' ? '-pdfa' : tool.id === 'protect-pdf' ? '-protected' : tool.id === 'unlock-pdf' ? '-unlocked' : ''}.${ext}`, bytes, mime }];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}
