/** PDF rendering via PDF.js (browser only). */
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Bytes } from './pdf';
import { ToolError } from './pdf';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function openPdf(bytes: Bytes) {
  try {
    // PDF.js transfers the buffer to its worker; give it a copy so the original stays intact.
    return await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  } catch (e) {
    if ((e as Error)?.name === 'PasswordException') throw new ToolError('This PDF is password-protected.');
    throw new ToolError('Could not open this PDF for rendering.');
  }
}

/** Render a page to a canvas at a given scale (1 = 72 dpi). */
export async function renderPage(doc: pdfjs.PDFDocumentProxy, pageNo: number, scale: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNo);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  page.cleanup();
  return canvas;
}

export async function thumbnails(bytes: Bytes, width = 160, signal?: AbortSignal): Promise<string[]> {
  const doc = await openPdf(bytes);
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (signal?.aborted) break;
    const page = await doc.getPage(i);
    const s = width / page.getViewport({ scale: 1 }).width;
    const c = await renderPage(doc, i, s);
    out.push(c.toDataURL('image/jpeg', 0.7));
  }
  await doc.destroy();
  return out;
}

export function canvasToBytes(c: HTMLCanvasElement, mime: string, quality?: number): Promise<Bytes> {
  return new Promise((res, rej) => c.toBlob(async (b) => b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new ToolError('Image encoding failed.')), mime, quality));
}

export async function pageSizes(doc: pdfjs.PDFDocumentProxy) {
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) { const v = (await doc.getPage(i)).getViewport({ scale: 1 }); out.push({ width: v.width, height: v.height }); }
  return out;
}

/** Extract text of every page (for compare / AI / search). */
export async function extractText(bytes: Bytes): Promise<string[]> {
  const doc = await openPdf(bytes);
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    pages.push(tc.items.map((it: any) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join('').trim());
  }
  await doc.destroy();
  return pages;
}
