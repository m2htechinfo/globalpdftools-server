/**
 * Core PDF engine (pure functions on bytes). Runs in the browser, in Electron and in Node (tests).
 * Every function returns NEW bytes; inputs are never mutated.
 */
import { PDFDocument, StandardFonts, rgb, degrees, PageSizes } from 'pdf-lib';

export type Bytes = Uint8Array;

export class ToolError extends Error {
  constructor(message: string) { super(message); this.name = 'ToolError'; }
}

export async function load(bytes: Bytes): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const msg = String((e as Error)?.message || e);
    if (/encrypt/i.test(msg)) throw new ToolError('This PDF is password-protected. Unlock it first.');
    throw new ToolError('This file could not be read as a PDF. It may be damaged.');
  }
}

export async function pageCount(bytes: Bytes): Promise<number> {
  return (await load(bytes)).getPageCount();
}

/** Parse "1-3,5,8-" into zero-based indices (validated against total). */
export function parseRanges(input: string, total: number): number[] {
  const out: number[] = [];
  const parts = input.split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new ToolError('Enter at least one page or range, e.g. 1-3,5');
  for (const p of parts) {
    const m = p.match(/^(\d+)?\s*(-)?\s*(\d+)?$/);
    if (!m || (!m[1] && !m[3])) throw new ToolError(`"${p}" is not a valid page range.`);
    const a = m[1] ? parseInt(m[1], 10) : 1;
    const b = m[2] ? (m[3] ? parseInt(m[3], 10) : total) : a;
    if (a < 1 || b > total || a > b) throw new ToolError(`Range "${p}" is outside 1–${total}.`);
    for (let i = a; i <= b; i++) out.push(i - 1);
  }
  return out;
}

async function copyPages(src: PDFDocument, indices: number[]): Promise<Bytes> {
  const doc = await PDFDocument.create();
  const pages = await doc.copyPages(src, indices);
  pages.forEach((p) => doc.addPage(p));
  return doc.save();
}

export async function merge(files: Bytes[]): Promise<Bytes> {
  if (files.length < 2) throw new ToolError('Add at least two PDFs to merge.');
  const out = await PDFDocument.create();
  for (const f of files) {
    const src = await load(f);
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

/** Split: 'each' = one file per page; 'ranges' = one file per comma-separated range; 'every' = chunks of n. */
export async function split(bytes: Bytes, mode: 'each' | 'ranges' | 'every', arg = ''): Promise<{ name: string; bytes: Bytes }[]> {
  const src = await load(bytes);
  const total = src.getPageCount();
  const groups: number[][] = [];
  if (mode === 'each') for (let i = 0; i < total; i++) groups.push([i]);
  else if (mode === 'every') {
    const n = parseInt(arg, 10);
    if (!n || n < 1) throw new ToolError('Enter how many pages each file should have.');
    for (let i = 0; i < total; i += n) groups.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k));
  } else {
    for (const r of arg.split(',').map((s) => s.trim()).filter(Boolean)) groups.push(parseRanges(r, total));
    if (!groups.length) throw new ToolError('Enter ranges, e.g. 1-3,4-6');
  }
  const res = [];
  for (const g of groups) {
    const label = g.length === 1 ? `${g[0] + 1}` : `${g[0] + 1}-${g[g.length - 1] + 1}`;
    res.push({ name: `pages-${label}.pdf`, bytes: await copyPages(src, g) });
  }
  return res;
}

export async function extract(bytes: Bytes, ranges: string): Promise<Bytes> {
  const src = await load(bytes);
  return copyPages(src, parseRanges(ranges, src.getPageCount()));
}

export async function deletePages(bytes: Bytes, ranges: string): Promise<Bytes> {
  const src = await load(bytes);
  const total = src.getPageCount();
  const del = new Set(parseRanges(ranges, total));
  const keep = src.getPageIndices().filter((i) => !del.has(i));
  if (!keep.length) throw new ToolError('You cannot delete every page.');
  return copyPages(src, keep);
}

/** Reorder using an explicit zero-based order list (may omit or repeat pages). */
export async function reorder(bytes: Bytes, order: number[]): Promise<Bytes> {
  const src = await load(bytes);
  const total = src.getPageCount();
  if (!order.length) throw new ToolError('No pages left in the new order.');
  if (order.some((i) => i < 0 || i >= total)) throw new ToolError('Invalid page in the new order.');
  return copyPages(src, order);
}

export async function duplicate(bytes: Bytes, ranges: string, copies = 1): Promise<Bytes> {
  const src = await load(bytes);
  const dup = new Set(parseRanges(ranges, src.getPageCount()));
  const order: number[] = [];
  for (const i of src.getPageIndices()) { order.push(i); if (dup.has(i)) for (let c = 0; c < copies; c++) order.push(i); }
  return copyPages(src, order);
}

/** Rotate by angle (90/180/270). indices undefined = all pages. Adds to existing rotation. */
export async function rotate(bytes: Bytes, angle: number, indices?: number[]): Promise<Bytes> {
  if (![90, 180, 270].includes(((angle % 360) + 360) % 360)) throw new ToolError('Rotation must be 90, 180 or 270 degrees.');
  const doc = await load(bytes);
  const set = indices ? new Set(indices) : null;
  doc.getPages().forEach((p, i) => {
    if (!set || set.has(i)) p.setRotation(degrees((p.getRotation().angle + angle) % 360));
  });
  return doc.save();
}

export type NumberPos = 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
export async function addPageNumbers(bytes: Bytes, opts: { pos?: NumberPos; start?: number; format?: string; size?: number } = {}): Promise<Bytes> {
  const { pos = 'bottom-center', start = 1, format = '{n} / {total}', size = 11 } = opts;
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const text = format.replace('{n}', String(i + start)).replace('{total}', String(pages.length + start - 1));
    const { width, height } = p.getSize();
    const w = font.widthOfTextAtSize(text, size);
    const margin = 24;
    const x = pos.endsWith('center') ? (width - w) / 2 : pos.endsWith('right') ? width - w - margin : margin;
    const y = pos.startsWith('top') ? height - margin - size : margin;
    p.drawText(text, { x, y, size, font, color: rgb(0.2, 0.2, 0.25) });
  });
  return doc.save();
}

export async function watermark(bytes: Bytes, text: string, opts: { opacity?: number; size?: number; color?: [number, number, number] } = {}): Promise<Bytes> {
  if (!text.trim()) throw new ToolError('Enter watermark text.');
  const { opacity = 0.18, size = 54, color = [0.08, 0.33, 0.63] } = opts;
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const p of doc.getPages()) {
    const { width, height } = p.getSize();
    const w = font.widthOfTextAtSize(text, size);
    const rad = Math.PI / 4;
    p.drawText(text, {
      x: width / 2 - (w / 2) * Math.cos(rad), y: height / 2 - (w / 2) * Math.sin(rad),
      size, font, color: rgb(...color), opacity, rotate: degrees(45)
    });
  }
  return doc.save();
}

/** Add text at a position on a page (PDF points, origin bottom-left). Standard fonts are Latin-only. */
export async function addText(bytes: Bytes, items: { page: number; x: number; y: number; text: string; size?: number }[]): Promise<Bytes> {
  const doc = await load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const it of items) {
    const p = doc.getPage(it.page);
    try { p.drawText(it.text, { x: it.x, y: it.y, size: it.size ?? 14, font, color: rgb(0, 0, 0) }); }
    catch { throw new ToolError('Built-in font supports English (Latin) characters only for Add Text.'); }
  }
  return doc.save();
}

/** Place a PNG/JPG image (signature, stamp, photo) on a page. */
export async function addImage(bytes: Bytes, img: Bytes, mime: string, place: { page: number; x: number; y: number; width: number }): Promise<Bytes> {
  const doc = await load(bytes);
  const emb = mime.includes('png') ? await doc.embedPng(img) : await doc.embedJpg(img);
  const h = (emb.height / emb.width) * place.width;
  doc.getPage(place.page).drawImage(emb, { x: place.x, y: place.y, width: place.width, height: h });
  return doc.save();
}

export const PAGE_SIZES: Record<string, [number, number]> = {
  A4: PageSizes.A4 as [number, number], Letter: PageSizes.Letter as [number, number],
  Legal: PageSizes.Legal as [number, number], A3: PageSizes.A3 as [number, number], A5: PageSizes.A5 as [number, number]
};

/** Images (JPG/PNG bytes) to PDF. fit: page size name or 'image' (page = image size). */
export async function imagesToPdf(images: { bytes: Bytes; mime: string }[], fit: string = 'A4', margin = 20): Promise<Bytes> {
  if (!images.length) throw new ToolError('Add at least one image.');
  const doc = await PDFDocument.create();
  for (const im of images) {
    const emb = im.mime.includes('png') ? await doc.embedPng(im.bytes) : im.mime.includes('jpeg') || im.mime.includes('jpg') ? await doc.embedJpg(im.bytes) : null;
    if (!emb) throw new ToolError('Only JPG and PNG can be embedded directly (WebP is converted first).');
    if (fit === 'image') {
      const p = doc.addPage([emb.width, emb.height]);
      p.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
    } else {
      let [W, H] = PAGE_SIZES[fit] ?? PAGE_SIZES.A4;
      if (emb.width > emb.height && W < H) [W, H] = [H, W];
      const p = doc.addPage([W, H]);
      const s = Math.min((W - 2 * margin) / emb.width, (H - 2 * margin) / emb.height, 1e9);
      const w = emb.width * s, h = emb.height * s;
      p.drawImage(emb, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
    }
  }
  return doc.save();
}

/** Scale every page to a target paper size (content scaled to fit, centered). */
export async function resizePages(bytes: Bytes, size: string): Promise<Bytes> {
  const target = PAGE_SIZES[size];
  if (!target) throw new ToolError('Unknown page size.');
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const embedded = await out.embedPages(src.getPages());
  embedded.forEach((ep) => {
    let [W, H] = target;
    if (ep.width > ep.height) [W, H] = [H, W];
    const s = Math.min(W / ep.width, H / ep.height);
    const p = out.addPage([W, H]);
    p.drawPage(ep, { x: (W - ep.width * s) / 2, y: (H - ep.height * s) / 2, xScale: s, yScale: s });
  });
  return out.save();
}

export async function getInfo(bytes: Bytes) {
  const doc = await load(bytes);
  const pages = doc.getPages().map((p, i) => ({ page: i + 1, width: Math.round(p.getWidth()), height: Math.round(p.getHeight()), rotation: p.getRotation().angle }));
  return {
    title: doc.getTitle() ?? '', author: doc.getAuthor() ?? '', subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '', creator: doc.getCreator() ?? '', producer: doc.getProducer() ?? '',
    created: doc.getCreationDate()?.toISOString() ?? '', modified: doc.getModificationDate()?.toISOString() ?? '',
    pageCount: pages.length, pages, sizeBytes: bytes.byteLength
  };
}

/** Removes Info-dictionary metadata and XMP stream. */
export async function removeMetadata(bytes: Bytes): Promise<Bytes> {
  const doc = await load(bytes);
  doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]);
  doc.setCreator(''); doc.setProducer('');
  doc.setCreationDate(new Date(0)); doc.setModificationDate(new Date(0));
  const { PDFName } = await import('pdf-lib');
  doc.catalog.delete(PDFName.of('Metadata'));
  return doc.save();
}

export async function setMetadata(bytes: Bytes, m: { title?: string; author?: string; subject?: string; keywords?: string }): Promise<Bytes> {
  const doc = await load(bytes);
  if (m.title !== undefined) doc.setTitle(m.title);
  if (m.author !== undefined) doc.setAuthor(m.author);
  if (m.subject !== undefined) doc.setSubject(m.subject);
  if (m.keywords !== undefined) doc.setKeywords(m.keywords.split(',').map((s) => s.trim()).filter(Boolean));
  return doc.save();
}

/** Re-save through pdf-lib: rebuilds xref table; repairs many minor structural faults. */
export async function repair(bytes: Bytes): Promise<Bytes> {
  let doc: PDFDocument;
  try { doc = await PDFDocument.load(bytes, { ignoreEncryption: false, throwOnInvalidObject: false, updateMetadata: false }); }
  catch { throw new ToolError('This PDF is too damaged to repair in the browser. Try the server repair (Ghostscript) if enabled.'); }
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, doc.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: true });
}

/** Lossless structural optimisation (object streams). Real but usually modest savings. */
export async function optimise(bytes: Bytes): Promise<Bytes> {
  const doc = await load(bytes);
  return doc.save({ useObjectStreams: true });
}

/** Build a PDF where each page is a JPEG image (used by strong compression, redaction, flatten). */
export async function jpegPagesToPdf(pages: { jpg: Bytes; width: number; height: number }[]): Promise<Bytes> {
  const doc = await PDFDocument.create();
  for (const pg of pages) {
    const emb = await doc.embedJpg(pg.jpg);
    const p = doc.addPage([pg.width, pg.height]);
    p.drawImage(emb, { x: 0, y: 0, width: pg.width, height: pg.height });
  }
  return doc.save();
}

/** Rebuild with an explicit page list: order, per-page extra rotation, omissions. */
export async function applyPageItems(bytes: Bytes, items: { src: number; rot: number }[]): Promise<Bytes> {
  const src = await load(bytes);
  if (!items.length) throw new ToolError('No pages left.');
  const doc = await PDFDocument.create();
  const pages = await doc.copyPages(src, items.map((i) => i.src));
  pages.forEach((p, k) => { if (items[k].rot) p.setRotation(degrees((p.getRotation().angle + items[k].rot) % 360)); doc.addPage(p); });
  return doc.save();
}

/** Place 2 pages side by side (or 4 in a grid) per sheet, with margin, on the target paper size. */
export async function nUp(bytes: Bytes, n: 2 | 4, size = 'A4', margin = 18): Promise<Bytes> {
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const emb = await out.embedPages(src.getPages());
  let [W, H] = PAGE_SIZES[size] ?? PAGE_SIZES.A4;
  if (n === 2) [W, H] = [H, W]; // landscape for 2-up
  const cols = 2, rows = n === 2 ? 1 : 2;
  const cw = (W - margin * (cols + 1)) / cols, ch = (H - margin * (rows + 1)) / rows;
  for (let i = 0; i < emb.length; i += n) {
    const p = out.addPage([W, H]);
    for (let k = 0; k < n && i + k < emb.length; k++) {
      const e = emb[i + k]; const c = k % cols, r = Math.floor(k / cols);
      const s = Math.min(cw / e.width, ch / e.height);
      const x = margin + c * (cw + margin) + (cw - e.width * s) / 2;
      const y = H - margin - (r + 1) * ch - r * margin + (ch - e.height * s) / 2;
      p.drawPage(e, { x, y, xScale: s, yScale: s });
    }
  }
  return out.save();
}

/** Add uniform white margin (points) around every page by scaling content in. */
export async function addMargins(bytes: Bytes, margin: number): Promise<Bytes> {
  const src = await load(bytes);
  const out = await PDFDocument.create();
  const emb = await out.embedPages(src.getPages());
  for (const e of emb) {
    const p = out.addPage([e.width, e.height]);
    const s = Math.min((e.width - 2 * margin) / e.width, (e.height - 2 * margin) / e.height);
    p.drawPage(e, { x: (e.width - e.width * s) / 2, y: (e.height - e.height * s) / 2, xScale: s, yScale: s });
  }
  return out.save();
}
