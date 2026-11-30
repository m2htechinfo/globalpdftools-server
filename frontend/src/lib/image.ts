/** Canvas-based image processing (browser only). */
import type { Bytes } from './pdf';
import { ToolError } from './pdf';
import { canvasToBytes } from './render';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } catch { throw new ToolError('This image could not be decoded.'); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

export function drawToCanvas(src: CanvasImageSource, sw: number, sh: number, w: number, h: number, opts: { bg?: string; crop?: { x: number; y: number; w: number; h: number } } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, c.width, c.height); }
  const cr = opts.crop ?? { x: 0, y: 0, w: sw, h: sh };
  ctx.drawImage(src, cr.x, cr.y, cr.w, cr.h, 0, 0, c.width, c.height);
  return c;
}

/** Encode to JPEG at the highest quality that fits within targetKB (binary search). Downscales if needed. */
export async function encodeToTargetKB(c: HTMLCanvasElement, targetKB: number, mime = 'image/jpeg'): Promise<{ bytes: Bytes; quality: number; scaled: boolean }> {
  const limit = targetKB * 1024;
  let canvas = c; let scaled = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    if (mime === 'image/png') {
      const b = await canvasToBytes(canvas, 'image/png');
      if (b.byteLength <= limit) return { bytes: b, quality: 1, scaled };
    } else {
      let lo = 0.05, hi = 0.95, best: Bytes | null = null, bq = 0;
      for (let i = 0; i < 8; i++) {
        const q = (lo + hi) / 2;
        const b = await canvasToBytes(canvas, mime, q);
        if (b.byteLength <= limit) { best = b; bq = q; lo = q; } else hi = q;
      }
      if (best) return { bytes: best, quality: bq, scaled };
    }
    canvas = drawToCanvas(canvas, canvas.width, canvas.height, canvas.width * 0.8, canvas.height * 0.8, { bg: mime === 'image/jpeg' ? '#fff' : undefined });
    scaled = true;
  }
  throw new ToolError(`Could not reach ${targetKB} KB. Try a larger target size.`);
}

export async function convertImage(file: Blob, mime: string, quality = 0.92): Promise<Bytes> {
  const img = await loadImage(file);
  const c = drawToCanvas(img, img.naturalWidth, img.naturalHeight, img.naturalWidth, img.naturalHeight, { bg: mime === 'image/jpeg' ? '#ffffff' : undefined });
  return canvasToBytes(c, mime, quality);
}

/** Ensure bytes are JPG or PNG (pdf-lib can't embed WebP). */
export async function toEmbeddable(file: File): Promise<{ bytes: Bytes; mime: string }> {
  if (file.type === 'image/jpeg' || file.type === 'image/png') return { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type };
  if (file.type === 'image/webp') return { bytes: await convertImage(file, 'image/jpeg', 0.92), mime: 'image/jpeg' };
  throw new ToolError(`${file.name}: unsupported image type.`);
}

export const mmToPx = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi);
