import { useEffect, useMemo, useState } from 'react';
import * as P from '../lib/pdf';
import { readBytes, baseName, fmtSize, type OutFile } from '../lib/files';
import { Dropzone, FileList, useJob, JobStatus, Field, inputCls, Select, PrimaryButton, ResetButton } from '../components/ToolKit';
import { ThumbGrid, usePdfThumbs, type PageItem } from '../components/ThumbGrid';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';

const pdfOut = (name: string, bytes: Uint8Array): OutFile => ({ name, bytes, mime: 'application/pdf' });

/* Single-PDF hook */
function useSinglePdf() {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setBytes(null); setPages(0); return; }
    readBytes(file).then(async (b) => { setBytes(b); try { setPages(await P.pageCount(b)); setErr(null); } catch (e) { setErr((e as Error).message); } });
  }, [file]);
  return { file, setFile, bytes, pages, err };
}

function SingleShell({ tool, s, children }: { tool: ToolDef; s: ReturnType<typeof useSinglePdf>; children: React.ReactNode }) {
  if (!s.file) return <Dropzone accept={tool.accept} onFiles={(f) => s.setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm">
        <span className="truncate"><b>{s.file.name}</b> · {fmtSize(s.file.size)}{s.pages ? ` · ${s.pages} pages` : ''}</span>
        <ResetButton onClick={() => s.setFile(null)} />
      </div>
      {s.err ? <p className="text-red-600" role="alert">{s.err}</p> : children}
    </div>
  );
}

export function MergeTool({ tool }: { tool: ToolDef }) {
  const [files, setFiles] = useState<File[]>([]);
  const job = useJob(); const { t } = useApp();
  return (
    <div className="space-y-5">
      <Dropzone accept={tool.accept} multiple compact={files.length > 0} onFiles={(f) => setFiles([...files, ...f])} />
      {files.length > 0 && <FileList files={files} setFiles={setFiles} sortable />}
      <PrimaryButton disabled={files.length < 2 || job.busy} onClick={() => job.run(async ({ progress }) => {
        const all = []; for (let i = 0; i < files.length; i++) { all.push(await readBytes(files[i])); progress((i + 1) / (files.length + 1), 'Reading files'); }
        return [pdfOut('merged.pdf', await P.merge(all))];
      })}>{t('process')} ({files.length})</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}

export function SplitTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [mode, setMode] = useState<'each' | 'ranges' | 'every'>('ranges');
  const [arg, setArg] = useState('1-2,3-');
  return (
    <SingleShell tool={tool} s={s}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Split mode"><Select value={mode} onChange={setMode} options={[['ranges', 'By custom ranges'], ['each', 'Every page into its own file'], ['every', 'Every N pages']]} /></Field>
        {mode !== 'each' && <Field label={mode === 'ranges' ? 'Ranges (one file per range)' : 'Pages per file'} hint={mode === 'ranges' ? 'e.g. 1-3,4-6,7-' : ''}><input className={inputCls} value={arg} onChange={(e) => setArg(e.target.value)} /></Field>}
      </div>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => (await P.split(s.bytes!, mode, arg)).map((r) => pdfOut(`${baseName(s.file!.name)}-${r.name}`, r.bytes)))}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function RangeTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [ranges, setRanges] = useState('1');
  const [copies, setCopies] = useState(1);
  const label = tool.id === 'extract-pages' ? 'Pages to extract' : tool.id === 'delete-pages' ? 'Pages to delete' : 'Pages to duplicate';
  return (
    <SingleShell tool={tool} s={s}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={label} hint={`e.g. 1,3,5-7 (1–${s.pages || '?'})`}><input className={inputCls} value={ranges} onChange={(e) => setRanges(e.target.value)} /></Field>
        {tool.id === 'duplicate-pages' && <Field label="Extra copies of each"><input type="number" min={1} max={20} className={inputCls} value={copies} onChange={(e) => setCopies(+e.target.value)} /></Field>}
      </div>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => {
        const b = s.bytes!; const n = baseName(s.file!.name);
        if (tool.id === 'extract-pages') return [pdfOut(`${n}-extracted.pdf`, await P.extract(b, ranges))];
        if (tool.id === 'delete-pages') return [pdfOut(`${n}-edited.pdf`, await P.deletePages(b, ranges))];
        return [pdfOut(`${n}-duplicated.pdf`, await P.duplicate(b, ranges, Math.max(1, Math.min(20, copies))))];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

/** Rotate + Rearrange share the visual page editor. */
export function PageEditorTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const { thumbs, loading } = usePdfThumbs(s.bytes);
  const [items, setItems] = useState<PageItem[]>([]);
  const [sel, setSel] = useState<Set<number>>(new Set());
  useEffect(() => { setItems(Array.from({ length: s.pages }, (_, i) => ({ src: i, rot: 0 }))); setSel(new Set()); }, [s.pages]);
  const rotateTool = tool.id === 'rotate-pdf';
  const rotateSel = (a: number) => setItems(items.map((it, i) => (sel.size === 0 || sel.has(i) ? { ...it, rot: (it.rot + a + 360) % 360 } : it)));
  return (
    <SingleShell tool={tool} s={s}>
      <div className="flex flex-wrap gap-2 text-sm">
        {rotateTool ? <>
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => rotateSel(270)}>⟲ Left {sel.size ? `(${sel.size} selected)` : '(all)'}</button>
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => rotateSel(90)}>⟳ Right {sel.size ? `(${sel.size} selected)` : '(all)'}</button>
          <span className="text-slate-500 self-center">Click pages to select; nothing selected = all pages.</span>
        </> : <>
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => setItems(items.slice().reverse())}>Reverse order</button>
          <button className="rounded-lg border px-3 py-1.5 hover:border-brand" onClick={() => setItems(Array.from({ length: s.pages }, (_, i) => ({ src: i, rot: 0 })))}>Reset</button>
          <span className="text-slate-500 self-center">Drag pages to reorder. Use the bin to remove a page.</span>
        </>}
      </div>
      <ThumbGrid thumbs={thumbs} loading={loading} items={items} setItems={setItems} selected={rotateTool ? sel : undefined} setSelected={rotateTool ? setSel : undefined} allowRotate allowDelete={!rotateTool} />
      <PrimaryButton disabled={!s.bytes || job.busy || !items.length} onClick={() => job.run(async () => [pdfOut(`${baseName(s.file!.name)}-${rotateTool ? 'rotated' : 'arranged'}.pdf`, await P.applyPageItems(s.bytes!, items))])}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function PageNumbersTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [pos, setPos] = useState<P.NumberPos>('bottom-center');
  const [format, setFormat] = useState('Page {n} of {total}');
  const [start, setStart] = useState(1); const [size, setSize] = useState(11);
  return (
    <SingleShell tool={tool} s={s}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Position"><Select value={pos} onChange={setPos} options={[['bottom-center', 'Bottom center'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left'], ['top-center', 'Top center'], ['top-right', 'Top right'], ['top-left', 'Top left']]} /></Field>
        <Field label="Format" hint="{n} = number, {total} = total"><input className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)} /></Field>
        <Field label="Start at"><input type="number" className={inputCls} value={start} onChange={(e) => setStart(+e.target.value)} /></Field>
        <Field label="Font size"><input type="number" min={6} max={36} className={inputCls} value={size} onChange={(e) => setSize(+e.target.value)} /></Field>
      </div>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => [pdfOut(`${baseName(s.file!.name)}-numbered.pdf`, await P.addPageNumbers(s.bytes!, { pos, format, start, size }))])}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function WatermarkTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [text, setText] = useState('CONFIDENTIAL'); const [op, setOp] = useState(18); const [size, setSize] = useState(54);
  return (
    <SingleShell tool={tool} s={s}>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Text (English letters)"><input className={inputCls} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label={`Opacity ${op}%`}><input type="range" min={5} max={80} value={op} onChange={(e) => setOp(+e.target.value)} className="w-full" /></Field>
        <Field label="Size"><input type="number" min={12} max={140} className={inputCls} value={size} onChange={(e) => setSize(+e.target.value)} /></Field>
      </div>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => {
        try { return [pdfOut(`${baseName(s.file!.name)}-watermarked.pdf`, await P.watermark(s.bytes!, text, { opacity: op / 100, size }))]; }
        catch (e) { if (e instanceof P.ToolError) throw e; throw new P.ToolError('Watermark text must use English (Latin) characters with the built-in font.'); }
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function PageSizeTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [size, setSize] = useState('A4');
  return (
    <SingleShell tool={tool} s={s}>
      <Field label="Target page size"><Select value={size} onChange={setSize} options={Object.keys(P.PAGE_SIZES).map((k) => [k, k] as [string, string])} /></Field>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => [pdfOut(`${baseName(s.file!.name)}-${size}.pdf`, await P.resizePages(s.bytes!, size))])}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function PrintPrepTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const [size, setSize] = useState('A4'); const [layout, setLayout] = useState<'1' | '2' | '4'>('1'); const [margin, setMargin] = useState(10);
  return (
    <SingleShell tool={tool} s={s}>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Paper"><Select value={size} onChange={setSize} options={[['A4', 'A4'], ['Legal', 'Legal'], ['Letter', 'Letter'], ['A3', 'A3']]} /></Field>
        <Field label="Pages per sheet"><Select value={layout} onChange={setLayout} options={[['1', '1 (normal)'], ['2', '2-up (landscape)'], ['4', '4-up']]} /></Field>
        <Field label="Margin (mm)"><input type="number" min={0} max={40} className={inputCls} value={margin} onChange={(e) => setMargin(+e.target.value)} /></Field>
      </div>
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => {
        const pt = margin * 72 / 25.4;
        let b = layout === '1' ? await P.resizePages(s.bytes!, size) : await P.nUp(s.bytes!, +layout as 2 | 4, size, pt);
        if (layout === '1' && margin > 0) b = await P.addMargins(b, pt);
        return [pdfOut(`${baseName(s.file!.name)}-print.pdf`, b)];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

export function SimpleTransformTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf(); const job = useJob(); const { t } = useApp();
  const fn = tool.id === 'remove-metadata' ? P.removeMetadata : P.repair;
  const suffix = tool.id === 'remove-metadata' ? 'clean' : 'repaired';
  return (
    <SingleShell tool={tool} s={s}>
      {tool.id === 'repair-pdf' && <p className="text-sm text-slate-600 dark:text-slate-400">Rebuilds the cross-reference table and page tree. Files with badly corrupted content streams may still fail; that will be reported, not hidden.</p>}
      <PrimaryButton disabled={!s.bytes || job.busy} onClick={() => job.run(async () => [pdfOut(`${baseName(s.file!.name)}-${suffix}.pdf`, await fn(s.bytes!))])}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </SingleShell>
  );
}

/** Repair needs to accept files that fail normal loading, so it bypasses the page-count check. */
export function RepairTool({ tool }: { tool: ToolDef }) {
  const [file, setFile] = useState<File | null>(null); const job = useJob(); const { t } = useApp();
  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-4">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name}</b><ResetButton onClick={() => { setFile(null); job.reset(); }} /></div>
      <p className="text-sm text-slate-600 dark:text-slate-400">Rebuilds the cross-reference table and page tree. Severely corrupted files will report an error instead of a fake result.</p>
      <PrimaryButton disabled={job.busy} onClick={() => job.run(async () => [pdfOut(`${baseName(file.name)}-repaired.pdf`, await P.repair(await readBytes(file)))])}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}

export function InfoTool({ tool }: { tool: ToolDef }) {
  const s = useSinglePdf();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof P.getInfo>> | null>(null);
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', keywords: '' });
  const job = useJob(); const { t } = useApp();
  useEffect(() => { if (s.bytes) P.getInfo(s.bytes).then((i) => { setInfo(i); setMeta({ title: i.title, author: i.author, subject: i.subject, keywords: i.keywords }); }).catch(() => setInfo(null)); }, [s.bytes]);
  const sizes = useMemo(() => {
    if (!info) return [];
    const m = new Map<string, number>();
    info.pages.forEach((p) => { const k = `${p.width}×${p.height} pt (${(p.width / 72 * 25.4).toFixed(0)}×${(p.height / 72 * 25.4).toFixed(0)} mm)`; m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()];
  }, [info]);
  return (
    <SingleShell tool={tool} s={s}>
      {info && <>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm rounded-xl border p-4 dark:border-slate-800">
          {[['Pages', info.pageCount], ['File size', fmtSize(info.sizeBytes)], ['Creator', info.creator || '—'], ['Producer', info.producer || '—'], ['Created', info.created || '—'], ['Modified', info.modified || '—']].map(([k, v]) => <div key={k as string} className="flex gap-2"><dt className="text-slate-500 w-24">{k}</dt><dd className="break-all">{v}</dd></div>)}
          <div className="sm:col-span-2"><dt className="text-slate-500">Page sizes</dt>{sizes.map(([k, n]) => <dd key={k}>{n} × {k}</dd>)}</div>
        </dl>
        {tool.id === 'pdf-metadata' && <>
          <div className="grid sm:grid-cols-2 gap-4">
            {(['title', 'author', 'subject', 'keywords'] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1)}><input className={inputCls} value={meta[k]} onChange={(e) => setMeta({ ...meta, [k]: e.target.value })} /></Field>)}
          </div>
          <PrimaryButton disabled={job.busy} onClick={() => job.run(async () => [pdfOut(`${baseName(s.file!.name)}.pdf`, await P.setMetadata(s.bytes!, meta))])}>Save metadata</PrimaryButton>
          <JobStatus job={job} />
        </>}
        {tool.id === 'pdf-info' && null}
      </>}
      {!info && <p className="text-slate-500">{t('processing')}</p>}
    </SingleShell>
  );
}
