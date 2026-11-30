/** Rasterise PDF pages to JPEG and rebuild (strong compression / flatten / redaction). Browser only. */
import { openPdf, renderPage, canvasToBytes } from './render';
import { jpegPagesToPdf, ToolError, type Bytes } from './pdf';

export async function rasterizePdf(bytes: Bytes, dpi: number, quality: number, opts: {
  progress?: (p: number) => void; grayscale?: boolean; onCanvas?: (pageIndex: number, c: HTMLCanvasElement, scale: number) => void; pages?: Set<number>;
} = {}): Promise<Bytes> {
  const doc = await openPdf(bytes);
  const scale = dpi / 72;
  const out: { jpg: Bytes; width: number; height: number }[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const c = await renderPage(doc, i, scale);
      if (opts.grayscale) {
        const ctx = c.getContext('2d')!; const d = ctx.getImageData(0, 0, c.width, c.height);
        for (let k = 0; k < d.data.length; k += 4) { const g = 0.299 * d.data[k] + 0.587 * d.data[k + 1] + 0.114 * d.data[k + 2]; d.data[k] = d.data[k + 1] = d.data[k + 2] = g; }
        ctx.putImageData(d, 0, 0);
      }
      opts.onCanvas?.(i - 1, c, scale);
      out.push({ jpg: await canvasToBytes(c, 'image/jpeg', quality), width: vp.width, height: vp.height });
      c.width = c.height = 0; // free memory
      opts.progress?.(i / doc.numPages);
    }
  } finally { await doc.destroy(); }
  if (!out.length) throw new ToolError('No pages were rendered.');
  return jpegPagesToPdf(out);
}

/** Search for settings that bring the file under targetBytes (largest quality that fits). */
export async function compressToTarget(bytes: Bytes, targetBytes: number, progress?: (p: number, l?: string) => void): Promise<{ bytes: Bytes; dpi: number; quality: number }> {
  const ladder: [number, number][] = [[150, 0.8], [150, 0.65], [120, 0.6], [110, 0.5], [96, 0.45], [85, 0.4], [72, 0.35], [72, 0.25], [60, 0.2]];
  let best: { bytes: Bytes; dpi: number; quality: number } | null = null;
  for (let i = 0; i < ladder.length; i++) {
    const [dpi, q] = ladder[i];
    progress?.(i / ladder.length, `Trying ${dpi} dpi, quality ${Math.round(q * 100)}%`);
    const b = await rasterizePdf(bytes, dpi, q);
    if (!best || b.byteLength < best.bytes.byteLength) best = { bytes: b, dpi, quality: q };
    if (b.byteLength <= targetBytes) return { bytes: b, dpi, quality: q };
  }
  throw new ToolError(`Could not reach the target. Smallest possible was ${(best!.bytes.byteLength / 1024).toFixed(0)} KB at ${best!.dpi} dpi. Try splitting the PDF or a larger target.`);
}
