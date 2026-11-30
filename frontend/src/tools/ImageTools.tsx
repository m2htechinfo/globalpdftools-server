import { useEffect, useState } from 'react';
import { loadImage, drawToCanvas, encodeToTargetKB } from '../lib/image';
import { canvasToBytes } from '../lib/render';
import { baseName, fmtSize, type OutFile } from '../lib/files';
import { Dropzone, FileList, useJob, JobStatus, Field, inputCls, Select, PrimaryButton, ResetButton } from '../components/ToolKit';
import { Cropper, initialCrop, type Crop } from '../components/Cropper';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';

const ext = (m: string) => (m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg');

export function ImageBatchTool({ tool }: { tool: ToolDef }) {
  const [files, setFiles] = useState<File[]>([]); const job = useJob(); const { t } = useApp();
  const [mode, setMode] = useState<'quality' | 'target'>('quality'); const [q, setQ] = useState(70); const [kb, setKb] = useState(100);
  const [rMode, setRMode] = useState<'px' | 'percent' | 'cm'>('px'); const [w, setW] = useState(800); const [h, setH] = useState(0); const [pct, setPct] = useState(50); const [dpi, setDpi] = useState(300);
  const [fmt, setFmt] = useState<'same' | 'image/jpeg' | 'image/png' | 'image/webp'>('same');
  const isCompress = tool.id === 'image-compressor', isResize = tool.id === 'image-resizer';
  const convertTo = tool.id === 'jpg-to-png' ? 'image/png' : tool.id === 'png-to-jpg' ? 'image/jpeg' : null;
  const original = files.reduce((a, f) => a + f.size, 0);
  return (
    <div className="space-y-5">
      <Dropzone accept={tool.accept} multiple compact={files.length > 0} onFiles={(f) => setFiles([...files, ...f])} />
      {files.length > 0 && <FileList files={files} setFiles={setFiles} />}
      {isCompress && <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Method"><Select value={mode} onChange={setMode} options={[['quality', 'By quality'], ['target', 'Target size (KB)']]} /></Field>
        {mode === 'quality' ? <Field label={`Quality ${q}%`}><input type="range" min={10} max={95} value={q} onChange={(e) => setQ(+e.target.value)} className="w-full" /></Field>
          : <Field label="Max KB per image"><input type="number" min={5} className={inputCls} value={kb} onChange={(e) => setKb(+e.target.value)} /></Field>}
        <Field label="Output format"><Select value={fmt} onChange={setFmt} options={[['same', 'Same (PNG→JPG for best savings)'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']]} /></Field>
      </div>}
      {isResize && <div className="grid sm:grid-cols-4 gap-4">
        <Field label="Resize by"><Select value={rMode} onChange={setRMode} options={[['px', 'Pixels'], ['cm', 'Centimetres'], ['percent', 'Percentage']]} /></Field>
        {rMode === 'percent' ? <Field label={`${pct}%`}><input type="range" min={5} max={200} value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full" /></Field> : <>
          <Field label={`Width (${rMode})`} hint="0 = auto"><input type="number" min={0} step={rMode === 'cm' ? 0.1 : 1} className={inputCls} value={w} onChange={(e) => setW(+e.target.value)} /></Field>
          <Field label={`Height (${rMode})`} hint="0 = keep ratio"><input type="number" min={0} step={rMode === 'cm' ? 0.1 : 1} className={inputCls} value={h} onChange={(e) => setH(+e.target.value)} /></Field>
          {rMode === 'cm' && <Field label="DPI"><input type="number" min={72} max={1200} className={inputCls} value={dpi} onChange={(e) => setDpi(+e.target.value)} /></Field>}
        </>}
      </div>}
      <PrimaryButton disabled={!files.length || job.busy} onClick={() => job.run(async ({ progress }) => {
        const out: OutFile[] = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i]; const img = await loadImage(f); const W = img.naturalWidth, H = img.naturalHeight;
          let tw = W, th = H;
          if (isResize) {
            if (rMode === 'percent') { tw = W * pct / 100; th = H * pct / 100; }
            else {
              const k = rMode === 'cm' ? dpi / 2.54 : 1; const ww = w * k, hh = h * k;
              if (!ww && !hh) throw new Error('Enter a width or height.');
              tw = ww || (hh * W / H); th = hh || (ww * H / W);
            }
          }
          let mime = convertTo ?? (isCompress ? (fmt === 'same' ? (f.type === 'image/png' ? 'image/jpeg' : f.type) : fmt) : f.type);
          const c = drawToCanvas(img, W, H, tw, th, { bg: mime === 'image/jpeg' ? '#ffffff' : undefined });
          let bytes: Uint8Array;
          if (isCompress && mode === 'target') { if (mime === 'image/png') mime = 'image/jpeg'; bytes = (await encodeToTargetKB(c, kb, mime)).bytes; }
          else bytes = await canvasToBytes(c, mime, isCompress ? q / 100 : 0.92);
          out.push({ name: `${baseName(f.name)}${isResize ? `-${Math.round(tw)}x${Math.round(th)}` : isCompress ? '-compressed' : ''}.${ext(mime)}`, bytes, mime });
          progress((i + 1) / files.length, `${i + 1} of ${files.length}`);
        }
        return out;
      })}>{t('process')} ({files.length})</PrimaryButton>
      <JobStatus job={job} original={isCompress ? original : undefined} />
    </div>
  );
}

export function CropTool({ tool }: { tool: ToolDef }) {
  const [file, setFile] = useState<File | null>(null); const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [ratio, setRatio] = useState('free'); const [crop, setCrop] = useState<Crop | null>(null); const job = useJob(); const { t } = useApp();
  const aspect = ratio === 'free' ? undefined : (([a, b]) => a / b)(ratio.split(':').map(Number));
  useEffect(() => { if (file) loadImage(file).then((i) => { setImg(i); setCrop(initialCrop(i, aspect)); }).catch((e) => job.setError(e.message)); }, [file]);
  useEffect(() => { if (img) setCrop(initialCrop(img, aspect)); }, [ratio]);
  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); setImg(null); job.reset(); }} /></div>
      <Field label="Aspect ratio"><Select value={ratio} onChange={setRatio} options={[['free', 'Free'], ['1:1', '1:1 square'], ['4:3', '4:3'], ['3:4', '3:4'], ['16:9', '16:9'], ['7:9', '7:9 (35×45 mm)']]} /></Field>
      {img && crop && <Cropper img={img} aspect={aspect} crop={crop} onChange={setCrop} />}
      {crop && <p className="text-xs text-slate-500 text-center">{Math.round(crop.w)} × {Math.round(crop.h)} px</p>}
      <PrimaryButton disabled={!img || job.busy} onClick={() => job.run(async () => {
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const c = drawToCanvas(img!, img!.naturalWidth, img!.naturalHeight, crop!.w, crop!.h, { crop: crop!, bg: mime === 'image/jpeg' ? '#fff' : undefined });
        return [{ name: `${baseName(file.name)}-cropped.${ext(mime)}`, bytes: await canvasToBytes(c, mime, 0.95), mime }];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}
