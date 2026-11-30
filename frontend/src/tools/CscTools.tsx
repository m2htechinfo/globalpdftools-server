import { useEffect, useState } from 'react';
import { loadImage, drawToCanvas, encodeToTargetKB, mmToPx, toEmbeddable } from '../lib/image';
import { canvasToBytes } from '../lib/render';
import { jpegPagesToPdf, imagesToPdf, merge, addImage, PAGE_SIZES, ToolError } from '../lib/pdf';
import { compressToTarget } from '../lib/rasterize';
import { readBytes, baseName, fmtSize, type OutFile } from '../lib/files';
import { Dropzone, FileList, useJob, JobStatus, Field, inputCls, Select, PrimaryButton, ResetButton } from '../components/ToolKit';
import { Cropper, initialCrop, type Crop } from '../components/Cropper';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';
import { ShieldCheck } from 'lucide-react';

const PT_PER_MM = 72 / 25.4;
const PrivacyNote = () => <p className="text-xs flex gap-1 text-emerald-700 dark:text-emerald-400"><ShieldCheck size={14} />Processed only on this device. Nothing is uploaded or stored. This tool prepares documents for printing/upload; it does not verify or alter official credentials.</p>;

function useImageFile() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!file) { setImg(null); return; } loadImage(file).then(setImg).catch((e) => setErr(e.message)); }, [file]);
  return { file, setFile, img, err };
}

/* ---------------- Passport Photo Maker ---------------- */
const PHOTO_PRESETS: Record<string, [number, number, string]> = {
  'in-passport': [51, 51, 'Indian Passport / US – 2×2 in (51×51 mm)'],
  'std-35x45': [35, 45, 'Standard 35×45 mm (PAN, visa, most forms)'],
  'stamp-25x35': [25, 35, 'Stamp size 25×35 mm'],
  '30x40': [30, 40, '30×40 mm'],
  custom: [35, 45, 'Custom size (mm)']
};
const SHEETS: Record<string, [number, number, string]> = { '4x6': [101.6, 152.4, '4×6 inch photo paper'], A4: [210, 297, 'A4 paper'] };

export function PassportPhotoTool({ tool }: { tool: ToolDef }) {
  const s = useImageFile(); const job = useJob(); const { t } = useApp();
  const [preset, setPreset] = useState('std-35x45'); const [cw, setCw] = useState(35); const [ch, setCh] = useState(45);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [bright, setBright] = useState(100); const [contrast, setContrast] = useState(100);
  const [sheet, setSheet] = useState('4x6'); const [copies, setCopies] = useState(8); const [border, setBorder] = useState(true);
  const [wMM, hMM] = preset === 'custom' ? [cw, ch] : PHOTO_PRESETS[preset];
  const aspect = wMM / hMM;
  useEffect(() => { if (s.img) setCrop(initialCrop(s.img, aspect)); }, [s.img, aspect]);
  const [sw, sh] = SHEETS[sheet];
  const gap = 3, margin = 5;
  const cols = Math.floor((sw - 2 * margin + gap) / (wMM + gap)), rows = Math.floor((sh - 2 * margin + gap) / (hMM + gap));
  const maxCopies = Math.max(0, cols * rows);
  if (!s.file) return <><Dropzone accept={tool.accept} onFiles={(f) => s.setFile(f[0])} /><div className="mt-3"><PrivacyNote /></div></>;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{s.file.name}</b><ResetButton onClick={() => { s.setFile(null); job.reset(); }} /></div>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Photo size"><Select value={preset} onChange={setPreset} options={Object.entries(PHOTO_PRESETS).map(([k, v]) => [k, v[2]] as [string, string])} /></Field>
        {preset === 'custom' && <><Field label="Width (mm)"><input type="number" min={10} max={100} className={inputCls} value={cw} onChange={(e) => setCw(+e.target.value)} /></Field>
          <Field label="Height (mm)"><input type="number" min={10} max={100} className={inputCls} value={ch} onChange={(e) => setCh(+e.target.value)} /></Field></>}
      </div>
      <p className="text-xs text-slate-500">Check the exact size and background rules of the office or portal you are applying to; requirements vary.</p>
      {s.img && crop && <div style={{ filter: `brightness(${bright}%) contrast(${contrast}%)` }}><Cropper img={s.img} aspect={aspect} crop={crop} onChange={setCrop} /></div>}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={`Brightness ${bright}%`}><input type="range" min={60} max={150} value={bright} onChange={(e) => setBright(+e.target.value)} className="w-full" /></Field>
        <Field label={`Contrast ${contrast}%`}><input type="range" min={60} max={150} value={contrast} onChange={(e) => setContrast(+e.target.value)} className="w-full" /></Field>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Print sheet"><Select value={sheet} onChange={setSheet} options={Object.entries(SHEETS).map(([k, v]) => [k, v[2]] as [string, string])} /></Field>
        <Field label={`Copies (max ${maxCopies})`}><input type="number" min={1} max={maxCopies} className={inputCls} value={Math.min(copies, maxCopies)} onChange={(e) => setCopies(+e.target.value)} /></Field>
        <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={border} onChange={(e) => setBorder(e.target.checked)} />Thin cut lines</label>
      </div>
      <PrintNote />
      <PrimaryButton disabled={!crop || job.busy || maxCopies < 1} onClick={() => job.run(async () => {
        const DPI = 300;
        const pw = mmToPx(wMM, DPI), ph = mmToPx(hMM, DPI);
        const photo = drawToCanvas(s.img!, s.img!.naturalWidth, s.img!.naturalHeight, pw, ph, { crop: crop!, bg: '#fff' });
        const pctx = photo.getContext('2d')!;
        if (bright !== 100 || contrast !== 100) { const tmp = drawToCanvas(photo, pw, ph, pw, ph); pctx.filter = `brightness(${bright}%) contrast(${contrast}%)`; pctx.drawImage(tmp, 0, 0); pctx.filter = 'none'; }
        const sheetC = document.createElement('canvas'); sheetC.width = mmToPx(sw, DPI); sheetC.height = mmToPx(sh, DPI);
        const ctx = sheetC.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, sheetC.width, sheetC.height);
        const n = Math.min(copies, maxCopies);
        for (let i = 0; i < n; i++) {
          const c = i % cols, r = Math.floor(i / cols);
          const x = mmToPx(margin + c * (wMM + gap), DPI), y = mmToPx(margin + r * (hMM + gap), DPI);
          ctx.drawImage(photo, x, y);
          if (border) { ctx.strokeStyle = '#bbb'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, pw + 1, ph + 1); }
        }
        const single = await canvasToBytes(photo, 'image/jpeg', 0.95);
        const sheetJpg = await canvasToBytes(sheetC, 'image/jpeg', 0.95);
        const pdf = await jpegPagesToPdf([{ jpg: sheetJpg, width: sw * PT_PER_MM, height: sh * PT_PER_MM }]);
        const b = baseName(s.file!.name);
        return [
          { name: `${b}-photo-${wMM}x${hMM}mm.jpg`, bytes: single, mime: 'image/jpeg' },
          { name: `${b}-sheet-${sheet}.jpg`, bytes: sheetJpg, mime: 'image/jpeg' },
          { name: `${b}-sheet-${sheet}.pdf`, bytes: pdf, mime: 'application/pdf' }
        ];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
      <PrivacyNote />
    </div>
  );
}
const PrintNote = () => <p className="text-xs text-slate-500">Print at 100% / “Actual size” (not “Fit to page”) so photos come out at the exact millimetre size.</p>;

/* ---------------- Signature Resizer ---------------- */
const SIG_PRESETS: Record<string, { w: number; h: number; min: number; max: number; label: string }> = {
  ssc: { w: 300, h: 100, min: 10, max: 20, label: 'Typical exam portal 300×100 px, 10–20 KB' },
  ibps: { w: 140, h: 60, min: 10, max: 20, label: 'Typical bank exam 140×60 px, 10–20 KB' },
  pan: { w: 400, h: 200, min: 1, max: 10, label: 'Small 400×200 px, under 10 KB' },
  custom: { w: 350, h: 150, min: 1, max: 50, label: 'Custom' }
};
export function SignatureResizerTool({ tool }: { tool: ToolDef }) {
  const s = useImageFile(); const job = useJob(); const { t } = useApp();
  const [preset, setPreset] = useState('ssc'); const p = SIG_PRESETS[preset];
  const [w, setW] = useState(p.w); const [h, setH] = useState(p.h); const [kb, setKb] = useState(p.max);
  const [fmt, setFmt] = useState<'image/jpeg' | 'image/png'>('image/jpeg'); const [white, setWhite] = useState(true); const [clean, setClean] = useState(true); const [cropTight, setCropTight] = useState(true);
  useEffect(() => { setW(p.w); setH(p.h); setKb(p.max); }, [preset]);
  if (!s.file) return <><Dropzone accept={tool.accept} onFiles={(f) => s.setFile(f[0])} /><div className="mt-3"><PrivacyNote /></div></>;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{s.file.name} · {fmtSize(s.file.size)}</b><ResetButton onClick={() => { s.setFile(null); job.reset(); }} /></div>
      {s.img && <img src={s.img.src} alt="Signature" className="max-h-40 mx-auto border rounded bg-white" />}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Field label="Preset"><Select value={preset} onChange={setPreset} options={Object.entries(SIG_PRESETS).map(([k, v]) => [k, v.label] as [string, string])} /></Field>
        <Field label="Width (px)"><input type="number" min={20} max={4000} className={inputCls} value={w} onChange={(e) => setW(+e.target.value)} /></Field>
        <Field label="Height (px)"><input type="number" min={20} max={4000} className={inputCls} value={h} onChange={(e) => setH(+e.target.value)} /></Field>
        <Field label="Max size (KB)"><input type="number" min={1} className={inputCls} value={kb} onChange={(e) => setKb(+e.target.value)} /></Field>
        <Field label="Format"><Select value={fmt} onChange={setFmt} options={[['image/jpeg', 'JPG'], ['image/png', 'PNG']]} /></Field>
        <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={white} onChange={(e) => setWhite(e.target.checked)} />White background</label>
        <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} />Clean paper shadows</label>
        <label className="flex items-center gap-2 text-sm mt-6"><input type="checkbox" checked={cropTight} onChange={(e) => setCropTight(e.target.checked)} />Auto-trim margins</label>
      </div>
      <p className="text-xs text-slate-500">Always confirm the exact pixel and KB limits printed in your form’s notification.</p>
      <PrimaryButton disabled={!s.img || job.busy} onClick={() => job.run(async () => {
        const img = s.img!; const W = img.naturalWidth, H = img.naturalHeight;
        const src = drawToCanvas(img, W, H, W, H, { bg: white || fmt === 'image/jpeg' ? '#fff' : undefined });
        const ctx = src.getContext('2d')!; const d = ctx.getImageData(0, 0, W, H);
        let minX = W, minY = H, maxX = 0, maxY = 0;
        for (let i = 0; i < d.data.length; i += 4) {
          const g = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
          if (clean && g > 170 && d.data[i + 3] > 0) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; }
          if (g < 170 && d.data[i + 3] > 40) { const p = i / 4, x = p % W, y = (p / W) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
        }
        ctx.putImageData(d, 0, 0);
        let crop = { x: 0, y: 0, w: W, h: H };
        if (cropTight && maxX > minX && maxY > minY) {
          const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.06);
          crop = { x: Math.max(0, minX - pad), y: Math.max(0, minY - pad), w: Math.min(W, maxX + pad) - Math.max(0, minX - pad), h: Math.min(H, maxY + pad) - Math.max(0, minY - pad) };
        }
        // Fit signature into w×h box preserving ratio, centered on white
        const out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d')!;
        if (white || fmt === 'image/jpeg') { o.fillStyle = '#fff'; o.fillRect(0, 0, w, h); }
        const sc = Math.min(w / crop.w, h / crop.h); const dw = crop.w * sc, dh = crop.h * sc;
        o.imageSmoothingQuality = 'high'; o.drawImage(src, crop.x, crop.y, crop.w, crop.h, (w - dw) / 2, (h - dh) / 2, dw, dh);
        const r = await encodeToTargetKB(out, kb, fmt);
        if (r.scaled) throw new ToolError(`At ${w}×${h} px the file cannot fit in ${kb} KB as ${fmt === 'image/png' ? 'PNG' : 'JPG'}. Try JPG or a larger KB limit.`);
        return [{ name: `signature-${w}x${h}.${fmt === 'image/png' ? 'png' : 'jpg'}`, bytes: r.bytes, mime: fmt }];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
      <PrivacyNote />
    </div>
  );
}

/* ---------------- ID card (Aadhaar / PAN / Voter / DL) front + back on A4 ---------------- */
const ID1: [number, number] = [85.6, 54];
export function IdCardTool({ tool }: { tool: ToolDef }) {
  const front = useImageFile(), back = useImageFile(); const job = useJob(); const { t } = useApp();
  const [cf, setCf] = useState<Crop | null>(null), [cb, setCb] = useState<Crop | null>(null);
  const [layout, setLayout] = useState<'stack' | 'side'>('stack'); const [copies, setCopies] = useState(1);
  const aspect = ID1[0] / ID1[1];
  useEffect(() => { if (front.img) setCf(initialCrop(front.img, aspect)); }, [front.img]);
  useEffect(() => { if (back.img) setCb(initialCrop(back.img, aspect)); }, [back.img]);
  return (
    <div className="space-y-5">
      <PrivacyNote />
      <div className="grid md:grid-cols-2 gap-6">
        {[['Front side', front, cf, setCf], ['Back side (optional)', back, cb, setCb]].map(([label, st, c, setC]: any) => (
          <div key={label} className="space-y-2">
            <h3 className="font-semibold">{label}</h3>
            {!st.file ? <Dropzone accept={tool.accept} compact onFiles={(f: File[]) => st.setFile(f[0])} /> : <>
              {st.img && c && <Cropper img={st.img} aspect={aspect} crop={c} onChange={setC} />}
              <ResetButton onClick={() => st.setFile(null)} />
            </>}
          </div>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Layout"><Select value={layout} onChange={setLayout} options={[['stack', 'Front above back'], ['side', 'Front beside back']]} /></Field>
        <Field label="Sets per page"><input type="number" min={1} max={4} className={inputCls} value={copies} onChange={(e) => setCopies(Math.max(1, Math.min(4, +e.target.value)))} /></Field>
      </div>
      <PrintNote />
      <PrimaryButton disabled={!front.img || !cf || job.busy} onClick={() => job.run(async () => {
        const DPI = 300; const [W, H] = [210, 297]; const cwp = mmToPx(ID1[0], DPI), chp = mmToPx(ID1[1], DPI);
        const fc = drawToCanvas(front.img!, 0, 0, cwp, chp, { crop: cf!, bg: '#fff' });
        const bc = back.img && cb ? drawToCanvas(back.img, 0, 0, cwp, chp, { crop: cb, bg: '#fff' }) : null;
        const page = document.createElement('canvas'); page.width = mmToPx(W, DPI); page.height = mmToPx(H, DPI);
        const ctx = page.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, page.width, page.height);
        const gap = mmToPx(8, DPI); const setW = layout === 'side' && bc ? cwp * 2 + gap : cwp; const setH = layout === 'stack' && bc ? chp * 2 + gap : chp;
        const top = mmToPx(15, DPI); const x0 = (page.width - setW) / 2;
        for (let k = 0; k < copies; k++) {
          const y0 = top + k * (setH + gap * 2);
          if (y0 + setH > page.height) break;
          ctx.drawImage(fc, x0, y0); ctx.strokeStyle = '#ccc'; ctx.strokeRect(x0, y0, cwp, chp);
          if (bc) { const bx = layout === 'side' ? x0 + cwp + gap : x0, by = layout === 'side' ? y0 : y0 + chp + gap; ctx.drawImage(bc, bx, by); ctx.strokeRect(bx, by, cwp, chp); }
        }
        const jpg = await canvasToBytes(page, 'image/jpeg', 0.92);
        return [
          { name: 'id-card-a4.pdf', bytes: await jpegPagesToPdf([{ jpg, width: W * PT_PER_MM, height: H * PT_PER_MM }]), mime: 'application/pdf' },
          { name: 'id-card-a4.jpg', bytes: jpg, mime: 'image/jpeg' }
        ];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}

/* ---------------- Certificate / Application form preparation ---------------- */
type Corner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
export function DocPrepTool({ tool }: { tool: ToolDef }) {
  const [files, setFiles] = useState<File[]>([]); const job = useJob(); const { t } = useApp();
  const [size, setSize] = useState('A4');
  const [photo, setPhoto] = useState<File | null>(null); const [photoPos, setPhotoPos] = useState<Corner>('top-right'); const [photoMM, setPhotoMM] = useState(35);
  const [sig, setSig] = useState<File | null>(null); const [sigPos, setSigPos] = useState<Corner>('bottom-right'); const [sigMM, setSigMM] = useState(50);
  const [page, setPage] = useState(1); const [kb, setKb] = useState(0);
  const corners: [Corner, string][] = [['top-right', 'Top right'], ['top-left', 'Top left'], ['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left']];
  return (
    <div className="space-y-5">
      <PrivacyNote />
      <Dropzone accept={tool.accept} multiple compact={files.length > 0} onFiles={(f) => setFiles([...files, ...f])} />
      {files.length > 0 && <FileList files={files} setFiles={setFiles} sortable />}
      <div className="grid sm:grid-cols-3 gap-4">
        <Field label="Page size"><Select value={size} onChange={setSize} options={[['A4', 'A4'], ['Legal', 'Legal']]} /></Field>
        <Field label="Place photo/signature on page"><input type="number" min={1} className={inputCls} value={page} onChange={(e) => setPage(+e.target.value)} /></Field>
        <Field label="Reduce to max KB" hint="0 = keep quality"><input type="number" min={0} className={inputCls} value={kb} onChange={(e) => setKb(+e.target.value)} /></Field>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border p-3 space-y-2 dark:border-slate-800"><b className="text-sm">Photo (optional)</b>
          {photo ? <p className="text-sm flex justify-between">{photo.name}<button className="text-red-600" onClick={() => setPhoto(null)}>Remove</button></p> : <Dropzone accept={['image/jpeg', 'image/png', 'image/webp']} compact onFiles={(f) => setPhoto(f[0])} />}
          <div className="grid grid-cols-2 gap-2"><Select value={photoPos} onChange={setPhotoPos} options={corners} /><input type="number" className={inputCls} value={photoMM} onChange={(e) => setPhotoMM(+e.target.value)} aria-label="Photo width mm" /></div>
        </div>
        <div className="rounded-xl border p-3 space-y-2 dark:border-slate-800"><b className="text-sm">Signature (optional)</b>
          {sig ? <p className="text-sm flex justify-between">{sig.name}<button className="text-red-600" onClick={() => setSig(null)}>Remove</button></p> : <Dropzone accept={['image/jpeg', 'image/png', 'image/webp']} compact onFiles={(f) => setSig(f[0])} />}
          <div className="grid grid-cols-2 gap-2"><Select value={sigPos} onChange={setSigPos} options={corners} /><input type="number" className={inputCls} value={sigMM} onChange={(e) => setSigMM(+e.target.value)} aria-label="Signature width mm" /></div>
        </div>
      </div>
      <PrimaryButton disabled={!files.length || job.busy} onClick={() => job.run(async ({ progress }) => {
        const parts: Uint8Array[] = []; const imgs: { bytes: Uint8Array; mime: string }[] = [];
        for (const f of files) {
          if (f.type === 'application/pdf') { if (imgs.length) parts.push(await imagesToPdf(imgs.splice(0), size)); parts.push(await readBytes(f)); }
          else imgs.push(await toEmbeddable(f));
        }
        if (imgs.length) parts.push(await imagesToPdf(imgs, size));
        let doc = parts.length > 1 ? await merge(parts) : parts[0];
        progress(0.4, 'Placing photo & signature');
        const { PDFDocument } = await import('pdf-lib');
        const pd = await PDFDocument.load(doc); const pi = page - 1;
        if (pi < 0 || pi >= pd.getPageCount()) throw new ToolError(`Page ${page} doesn't exist (document has ${pd.getPageCount()} pages).`);
        const { width: PW, height: PH } = pd.getPage(pi).getSize(); const m = 28;
        const place = async (f: File, pos: Corner, wmm: number) => {
          const e = await toEmbeddable(f); const img = await loadImage(f);
          const w = wmm * PT_PER_MM, h = w * img.naturalHeight / img.naturalWidth;
          const x = pos.endsWith('right') ? PW - m - w : m, y = pos.startsWith('top') ? PH - m - h : m;
          doc = await addImage(doc, e.bytes, e.mime, { page: pi, x, y, width: w });
        };
        if (photo) await place(photo, photoPos, photoMM);
        if (sig) await place(sig, sigPos, sigMM);
        if (kb > 0 && doc.byteLength > kb * 1024) doc = (await compressToTarget(doc, kb * 1024, (p, l) => progress(0.5 + p / 2, l))).bytes;
        return [{ name: `${baseName(files[0].name)}-prepared.pdf`, bytes: doc, mime: 'application/pdf' }] as OutFile[];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
    </div>
  );
}
export { PAGE_SIZES };
