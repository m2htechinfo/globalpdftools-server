import { useEffect, useRef, useState } from 'react';
import { Type, ImagePlus, Square, Circle, Highlighter, Pencil, MessageSquare, Eraser, SquareX, MousePointer2, Undo2, Trash2, Signature } from 'lucide-react';
import { readBytes, baseName, fmtSize } from '../lib/files';
import { thumbnails } from '../lib/render';
import { applyEdits, flattenPages, type EditObj } from '../lib/edit';
import { loadImage, drawToCanvas } from '../lib/image';
import { canvasToBytes } from '../lib/render';
import { Dropzone, useJob, JobStatus, PrimaryButton, ResetButton, inputCls } from '../components/ToolKit';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';

type Mode = 'select' | 'text' | 'image' | 'signature' | 'rect' | 'ellipse' | 'highlight' | 'draw' | 'note' | 'whiteout' | 'redact';
const MODES: [Mode, any, string][] = [
  ['select', MousePointer2, 'Select / move'], ['text', Type, 'Add text'], ['whiteout', Eraser, 'White-out (cover old text, then add new)'],
  ['image', ImagePlus, 'Add image'], ['signature', Signature, 'Add signature'], ['highlight', Highlighter, 'Highlight'], ['draw', Pencil, 'Draw'],
  ['rect', Square, 'Rectangle'], ['ellipse', Circle, 'Ellipse'], ['note', MessageSquare, 'Comment'], ['redact', SquareX, 'Redact (secure)']
];

function SignaturePad({ onDone, onCancel }: { onDone: (png: Uint8Array, ratio: number) => void; onCancel: () => void }) {
  const c = useRef<HTMLCanvasElement>(null); const drawing = useRef(false);
  useEffect(() => { const ctx = c.current!.getContext('2d')!; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#0b1f4d'; }, []);
  const pos = (e: React.PointerEvent) => { const r = c.current!.getBoundingClientRect(); return [(e.clientX - r.left) * c.current!.width / r.width, (e.clientY - r.top) * c.current!.height / r.height]; };
  return (
    <div className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-4" role="dialog" aria-label="Draw signature">
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-lg space-y-3">
        <b>Draw your signature</b>
        <canvas ref={c} width={600} height={200} className="w-full border rounded-xl bg-white touch-none"
          onPointerDown={(e) => { drawing.current = true; const [x, y] = pos(e); const ctx = c.current!.getContext('2d')!; ctx.beginPath(); ctx.moveTo(x, y); }}
          onPointerMove={(e) => { if (!drawing.current) return; const [x, y] = pos(e); const ctx = c.current!.getContext('2d')!; ctx.lineTo(x, y); ctx.stroke(); }}
          onPointerUp={() => (drawing.current = false)} />
        <div className="flex gap-2 justify-end">
          <button className="px-3 py-2" onClick={() => c.current!.getContext('2d')!.clearRect(0, 0, 600, 200)}>Clear</button>
          <button className="px-3 py-2" onClick={onCancel}>Cancel</button>
          <button className="px-4 py-2 rounded-lg bg-brand text-white" onClick={async () => onDone(await canvasToBytes(c.current!, 'image/png'), 3)}>Use signature</button>
        </div>
      </div>
    </div>
  );
}

export function EditorTool({ tool }: { tool: ToolDef }) {
  const [file, setFile] = useState<File | null>(null); const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<string[]>([]); const [objs, setObjs] = useState<EditObj[]>([]);
  const [mode, setMode] = useState<Mode>(tool.id === 'sign-pdf' ? 'signature' : tool.id === 'redact-pdf' ? 'redact' : 'text');
  const [color, setColor] = useState('#1455A0'); const [size, setSize] = useState(14);
  const [pendingImg, setPendingImg] = useState<{ png: Uint8Array; ratio: number; url: string } | null>(null);
  const [pad, setPad] = useState(false); const [sel, setSel] = useState<number | null>(null);
  const draft = useRef<{ page: number; sx: number; sy: number; pts?: [number, number][] } | null>(null);
  const [preview, setPreview] = useState<EditObj | null>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const job = useJob(); const { t } = useApp();

  useEffect(() => { if (!file) return; readBytes(file).then(async (b) => { setBytes(b); try { setPages(await thumbnails(b, 900)); } catch (e) { job.setError((e as Error).message); } }); }, [file]);
  useEffect(() => { if (mode === 'signature' && !pendingImg && file) setPad(true); }, [mode, file]);

  const norm = (e: React.PointerEvent, el: HTMLElement) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as [number, number]; };
  const onDown = (page: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && mode === 'select') return;
    const [u, v] = norm(e, e.currentTarget);
    if (mode === 'text' || mode === 'note') {
      const text = prompt(mode === 'text' ? 'Text to add (Hindi/Urdu supported):' : 'Comment:'); if (!text) return;
      setObjs([...objs, mode === 'text' ? { kind: 'text', page, x: u, y: v, text, size, color } : { kind: 'note', page, x: u, y: v, text }]); return;
    }
    if ((mode === 'image' || mode === 'signature') && pendingImg) {
      const w = 0.25, h = (w / pendingImg.ratio) * (e.currentTarget.clientWidth / e.currentTarget.clientHeight);
      setObjs([...objs, { kind: 'image', page, x: u - w / 2, y: v - h / 2, w, h, png: pendingImg.png }]); return;
    }
    if (mode === 'select') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draft.current = { page, sx: u, sy: v, pts: mode === 'draw' ? [[u, v]] : undefined };
  };
  const onMove = (page: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draft.current; if (!d || d.page !== page) return;
    const [u, v] = norm(e, e.currentTarget);
    if (mode === 'draw') { d.pts!.push([u, v]); setPreview({ kind: 'draw', page, points: [...d.pts!], color, width: 2 }); }
    else setPreview({ kind: mode as any, page, x: Math.min(u, d.sx), y: Math.min(v, d.sy), w: Math.abs(u - d.sx), h: Math.abs(v - d.sy), color: mode === 'highlight' ? '#FFE14D' : color });
  };
  const onUp = () => { if (preview) setObjs([...objs, preview]); setPreview(null); draft.current = null; };

  const pickImage = async (f: File) => {
    const img = await loadImage(f); const c = drawToCanvas(img, img.naturalWidth, img.naturalHeight, Math.min(1600, img.naturalWidth), Math.min(1600, img.naturalWidth) * img.naturalHeight / img.naturalWidth);
    const png = await canvasToBytes(c, 'image/png'); setPendingImg({ png, ratio: img.naturalWidth / img.naturalHeight, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })) });
  };

  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  const imgUrl = (o: EditObj) => o.kind === 'image' ? URL.createObjectURL(new Blob([o.png], { type: 'image/png' })) : '';
  const renderObj = (o: EditObj, i: number, ghost = false) => {
    const cls = `absolute ${sel === i ? 'ring-2 ring-accent' : ''} ${ghost ? 'opacity-70' : ''}`;
    const click = (e: React.MouseEvent) => { if (mode === 'select') { e.stopPropagation(); setSel(i); } };
    const dragMove = (e: React.PointerEvent) => {
      if (mode !== 'select' || ghost) return; e.stopPropagation();
      const parent = (e.currentTarget as HTMLElement).parentElement!; const r = parent.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY; const base = objs[i];
      const mv = (ev: PointerEvent) => { const du = (ev.clientX - sx) / r.width, dv = (ev.clientY - sy) / r.height;
        setObjs((all) => all.map((x, k) => k !== i ? x : x.kind === 'draw' ? { ...x, points: (base as any).points.map(([a, b]: number[]) => [a + du, b + dv]) } : { ...x, x: (base as any).x + du, y: (base as any).y + dv } as EditObj)); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); setSel(i);
    };
    const common = { key: i, onClick: click, onPointerDown: dragMove };
    switch (o.kind) {
      case 'text': return <div {...common} className={cls + ' whitespace-pre leading-tight cursor-move'} style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, color: o.color, fontSize: `calc(${o.size} / 612 * 100cqw)` }}>{o.text}</div>;
      case 'note': return <div {...common} title={o.text} className={cls + ' w-4 h-4 bg-yellow-300 border border-yellow-600 cursor-move'} style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%` }} />;
      case 'image': return <img {...common} src={imgUrl(o)} alt="" className={cls + ' cursor-move'} style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.w * 100}%`, height: `${o.h * 100}%` }} />;
      case 'draw': return <svg {...common} className={cls + ' inset-0 w-full h-full pointer-events-none'} viewBox="0 0 1 1" preserveAspectRatio="none"><polyline points={o.points.map((p) => p.join(',')).join(' ')} fill="none" stroke={o.color} strokeWidth={0.003} style={{ pointerEvents: mode === 'select' ? 'stroke' : 'none' }} /></svg>;
      default: {
        const st: React.CSSProperties = { left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.w * 100}%`, height: `${o.h * 100}%` };
        const k = o.kind; const look = k === 'highlight' ? 'bg-yellow-300/40' : k === 'whiteout' ? 'bg-white' : k === 'redact' ? 'bg-black' : k === 'ellipse' ? 'rounded-[50%] border-2' : 'border-2';
        return <div {...common} className={cls + ' cursor-move ' + look} style={{ ...st, borderColor: o.color }} />;
      }
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); setObjs([]); setPages([]); job.reset(); }} /></div>
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-1 rounded-xl border bg-white/95 dark:bg-slate-900/95 dark:border-slate-800 p-2 backdrop-blur">
        {MODES.map(([m, I, label]) => <button key={m} title={label} aria-label={label} aria-pressed={mode === m}
          onClick={() => { setMode(m); setSel(null); if (m === 'image') imgInput.current?.click(); if (m === 'signature') setPad(true); }}
          className={`p-2 rounded-lg ${mode === m ? 'bg-brand text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}><I size={18} /></button>)}
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Color" className="w-9 h-9 rounded" />
        <input type="number" min={6} max={96} value={size} onChange={(e) => setSize(+e.target.value)} aria-label="Font size" className={inputCls + ' !w-20'} />
        <button title="Undo" onClick={() => setObjs(objs.slice(0, -1))} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"><Undo2 size={18} /></button>
        <button title="Delete selected" disabled={sel === null} onClick={() => { setObjs(objs.filter((_, i) => i !== sel)); setSel(null); }} className="p-2 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-30"><Trash2 size={18} /></button>
        {pendingImg && (mode === 'image' || mode === 'signature') && <span className="text-xs text-slate-500 flex items-center gap-1"><img src={pendingImg.url} className="h-6 bg-white border" alt="" />Tap the page to place</span>}
      </div>
      <input ref={imgInput} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) pickImage(f); e.target.value = ''; }} />
      {mode === 'whiteout' && <p className="text-xs text-slate-500">Existing PDF text can’t be re-typed in place reliably. Cover the old words with white-out, then add new text on top.</p>}
      {mode === 'redact' && <p className="text-xs text-amber-700">Redacted pages are flattened to images when saved, so the hidden text is permanently removed (not just covered).</p>}
      <div className="space-y-6">
        {pages.map((src, p) => (
          <div key={p} className="relative mx-auto max-w-3xl shadow-card bg-white select-none touch-none" style={{ containerType: 'inline-size' } as any}
            onPointerDown={onDown(p)} onPointerMove={onMove(p)} onPointerUp={onUp}>
            <img src={src} alt={`Page ${p + 1}`} className="w-full block pointer-events-none" draggable={false} />
            {objs.map((o, i) => o.page === p && renderObj(o, i))}
            {preview && preview.page === p && renderObj(preview, -1, true)}
            <span className="absolute -left-8 top-0 text-xs text-slate-400">{p + 1}</span>
          </div>
        ))}
      </div>
      {pad && <SignaturePad onCancel={() => { setPad(false); if (!pendingImg) setMode('select'); }} onDone={(png) => { setPad(false); loadImage(new Blob([png], { type: 'image/png' })).then((i) => setPendingImg({ png, ratio: i.naturalWidth / i.naturalHeight, url: URL.createObjectURL(new Blob([png], { type: 'image/png' })) })); }} />}
      {mode === 'signature' && !pad && <button className="text-sm text-brand underline" onClick={() => imgInput.current?.click()}>Or upload a signature image</button>}
      <div className="sticky bottom-3 z-20"><PrimaryButton disabled={!bytes || !objs.length || job.busy} onClick={() => job.run(async ({ progress }) => {
        progress(0.3, 'Applying edits');
        const r = await applyEdits(bytes!, objs);
        progress(0.6, r.redactPages.length ? 'Securing redactions' : 'Saving');
        const out = await flattenPages(r.bytes, r.redactPages);
        return [{ name: `${baseName(file.name)}-edited.pdf`, bytes: out, mime: 'application/pdf' }];
      })}>{t('process')} ({objs.length} edits)</PrimaryButton></div>
      <JobStatus job={job} />
    </div>
  );
}

