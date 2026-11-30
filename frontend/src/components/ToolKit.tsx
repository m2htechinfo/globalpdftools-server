import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { takeHandoff } from '../lib/handoff';
import { Upload, X, GripVertical, Download, AlertTriangle, Loader2, RotateCcw, FileText, ChevronUp, ChevronDown, Archive } from 'lucide-react';
import { useApp } from '../i18n';
import { validateFile, fmtSize, download, downloadZip, MAX_FILE_MB, type OutFile } from '../lib/files';
import { ToolError } from '../lib/pdf';

/* ---------- Dropzone ---------- */
export function Dropzone({ accept, multiple, onFiles, compact }: { accept: string[]; multiple?: boolean; onFiles: (f: File[]) => void; compact?: boolean }) {
  const { t } = useApp();
  const [over, setOver] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const htmlAccept = accept.map((a) => a === 'office' ? '.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp' : a === 'text/html' ? '.html,.htm' : a).join(',');
  const handle = useCallback(async (list: FileList | null) => {
    if (!list) return;
    const arr = Array.from(list).slice(0, multiple ? 200 : 1);
    const bad: string[] = []; const good: File[] = [];
    for (const f of arr) { const e = await validateFile(f, accept); e ? bad.push(e) : good.push(f); }
    setErrs(bad);
    if (good.length) onFiles(good);
  }, [accept, multiple, onFiles]);
  useEffect(() => { const f = takeHandoff(); if (f.length) { const dt = new DataTransfer(); f.forEach((x) => dt.items.add(x)); handle(dt.files); } }, []);
  return (
    <div>
      <button type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
        className={`w-full rounded-2xl border-2 border-dashed transition ${compact ? 'p-4' : 'p-10'} flex flex-col items-center gap-3 text-center
          ${over ? 'border-violet bg-violet/5 scale-[1.01]' : 'border-brand/30 hover:border-brand bg-brand-50/50 dark:bg-slate-900'}`}>
        <span className="grid place-items-center w-14 h-14 rounded-full bg-gradient-to-br from-brand to-violet text-white shadow-lg"><Upload /></span>
        <span className="font-semibold">{t('dropHere')}</span>
        {!compact && <span className="text-sm text-slate-500">{t('dropHint', { mb: MAX_FILE_MB })}</span>}
      </button>
      <input ref={input} type="file" hidden accept={htmlAccept} multiple={multiple} onChange={(e) => { handle(e.target.files); e.target.value = ''; }} />
      {errs.map((e) => <p key={e} className="mt-2 text-sm text-red-600 flex gap-2"><AlertTriangle size={16} />{e}</p>)}
    </div>
  );
}

/* ---------- Ordered file list ---------- */
export function FileList({ files, setFiles, sortable }: { files: File[]; setFiles: (f: File[]) => void; sortable?: boolean }) {
  const { t } = useApp();
  const [drag, setDrag] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= files.length) return;
    const n = files.slice(); const [x] = n.splice(from, 1); n.splice(to, 0, x); setFiles(n);
  };
  return (
    <ul className="space-y-2">
      {files.map((f, i) => (
        <li key={f.name + i} draggable={sortable}
          onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
          className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
          {sortable && <GripVertical className="text-slate-400 cursor-grab shrink-0" size={18} />}
          <FileText className="text-brand shrink-0" size={18} />
          <span className="truncate flex-1 text-sm">{f.name}</span>
          <span className="text-xs text-slate-500">{fmtSize(f.size)}</span>
          {sortable && <>
            <button aria-label="Move up" className="p-1 hover:text-brand" onClick={() => move(i, i - 1)}><ChevronUp size={16} /></button>
            <button aria-label="Move down" className="p-1 hover:text-brand" onClick={() => move(i, i + 1)}><ChevronDown size={16} /></button>
          </>}
          <button aria-label={t('remove')} className="p-1 hover:text-red-600" onClick={() => setFiles(files.filter((_, k) => k !== i))}><X size={16} /></button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Job runner with progress, cancel, honest errors ---------- */
export interface JobCtx { signal: AbortSignal; progress: (p: number, label?: string) => void }
export function useJob() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<OutFile[] | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const run = async (fn: (ctx: JobCtx) => Promise<OutFile[]>) => {
    setBusy(true); setError(null); setOutputs(null); setProgress(0);
    ctrl.current = new AbortController();
    const signal = ctrl.current.signal;
    try {
      const res = await fn({ signal, progress: (p, l) => { if (signal.aborted) throw new ToolError('Cancelled.'); setProgress(p); if (l) setLabel(l); } });
      if (signal.aborted) throw new ToolError('Cancelled.');
      if (!res.length) throw new ToolError('No output was produced.');
      setOutputs(res);
    } catch (e) {
      setError(e instanceof ToolError ? e.message : `Processing failed: ${(e as Error)?.message || e}`);
      console.error(e);
    } finally { setBusy(false); setLabel(''); }
  };
  return { busy, progress, label, error, outputs, run, cancel: () => ctrl.current?.abort(), reset: () => { setOutputs(null); setError(null); } , setError };
}

export function JobStatus({ job, original }: { job: ReturnType<typeof useJob>; original?: number }) {
  const { t } = useApp();
  return (
    <div className="space-y-4">
      {job.busy && (
        <div className="rounded-xl border border-brand/20 p-4 bg-brand-50/60 dark:bg-slate-900" role="status">
          <div className="flex items-center gap-2 font-medium"><Loader2 className="animate-spin text-brand" size={18} />{job.label || t('processing')} {Math.round(job.progress * 100)}%</div>
          <div className="mt-3 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-gradient-to-r from-brand to-violet transition-all" style={{ width: `${job.progress * 100}%` }} /></div>
          <button onClick={job.cancel} className="mt-3 text-sm text-red-600 hover:underline">{t('cancel')}</button>
        </div>
      )}
      {job.error && <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-4 text-red-700 dark:text-red-300 flex gap-2" role="alert"><AlertTriangle className="shrink-0" />{job.error}</div>}
      {job.outputs && <Results files={job.outputs} original={original} />}
    </div>
  );
}

export function Results({ files, original }: { files: OutFile[]; original?: number }) {
  const { t } = useApp();
  const total = files.reduce((a, f) => a + f.bytes.byteLength, 0);
  const [preview, setPreview] = useState<string | null>(null);
  const openPreview = (f: OutFile) => {
    const url = URL.createObjectURL(new Blob([f.bytes], { type: f.mime }));
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return url; });
  };
  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-3">
      <p className="font-semibold text-emerald-800 dark:text-emerald-300">
        ✓ {files.length} file{files.length > 1 ? 's' : ''} ready · {fmtSize(total)}
        {original ? <> · {t('original')} {fmtSize(original)} ({total < original ? `${Math.round((1 - total / original) * 100)}% ${t('saved')}` : 'no reduction'})</> : null}
      </p>
      <ul className="space-y-2 max-h-72 overflow-auto">
        {files.map((f, i) => (
          <li key={i} className="flex items-center gap-2 text-sm bg-white dark:bg-slate-900 rounded-lg px-3 py-2">
            <span className="truncate flex-1">{f.name}</span><span className="text-slate-500">{fmtSize(f.bytes.byteLength)}</span>
            {(f.mime.startsWith('image/') || f.mime === 'application/pdf') && <button className="text-brand hover:underline" onClick={() => openPreview(f)}>{t('open')}</button>}
            <button onClick={() => download(f.name, f.bytes, f.mime)} className="inline-flex items-center gap-1 rounded-lg bg-brand text-white px-3 py-1.5 hover:bg-brand-700"><Download size={14} />{t('download')}</button>
          </li>
        ))}
      </ul>
      {files.length > 1 && <button onClick={() => downloadZip(files, 'global-pdf-tools.zip')} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-violet text-white px-4 py-2 font-medium"><Archive size={16} />{t('downloadAll')}</button>}
      {preview && (
        <div className="rounded-xl overflow-hidden border bg-white">
          {files.some((f) => f.mime === 'application/pdf') && preview ? <iframe title="preview" src={preview} className="w-full h-[70vh]" /> : null}
          <img src={preview} alt="" className="max-h-[70vh] mx-auto" onError={(e) => ((e.target as HTMLElement).style.display = 'none')} />
        </div>
      )}
    </div>
  );
}

/* ---------- Form bits ---------- */
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block text-sm"><span className="font-medium">{label}</span><div className="mt-1">{children}</div>{hint && <span className="text-xs text-slate-500">{hint}</span>}</label>
);
export const inputCls = 'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand';
export function Select<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}
export function PrimaryButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return <button disabled={disabled} onClick={onClick} className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-brand to-violet text-white font-semibold px-6 py-3 shadow-card disabled:opacity-50 disabled:cursor-not-allowed hover:brightness-110 transition">{children}</button>;
}
export function ResetButton({ onClick }: { onClick: () => void }) {
  const { t } = useApp();
  return <button onClick={onClick} className="inline-flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300 hover:text-brand"><RotateCcw size={14} />{t('startOver')}</button>;
}
