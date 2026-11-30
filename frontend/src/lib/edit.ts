/** Apply editor objects to a PDF. Coordinates are page-normalised (0..1, origin top-left of the page as displayed). */
import { PDFDocument, StandardFonts, rgb, degrees, BlendMode, PDFName, PDFString, type PDFPage } from 'pdf-lib';
import { load, type Bytes } from './pdf';

export type EditObj =
  | { kind: 'text'; page: number; x: number; y: number; text: string; size: number; color: string }
  | { kind: 'image'; page: number; x: number; y: number; w: number; h: number; png: Bytes }
  | { kind: 'rect' | 'ellipse' | 'highlight' | 'whiteout' | 'redact'; page: number; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'draw'; page: number; points: [number, number][]; color: string; width: number }
  | { kind: 'note'; page: number; x: number; y: number; text: string };

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const isLatin = (s: string) => /^[\x20-\x7E\u00A0-\u00FF\n]*$/.test(s);

/** Replace rotated pages with upright copies so display coordinates map directly. */
async function bakeRotation(doc: PDFDocument, indices: Set<number>) {
  for (const i of indices) {
    const p = doc.getPage(i); const r = ((p.getRotation().angle % 360) + 360) % 360;
    if (!r) continue;
    const { width: W, height: H } = p.getSize();
    const [emb] = await doc.embedPages([p]);
    const nw = r === 180 ? W : H, nh = r === 180 ? H : W;
    const np = doc.insertPage(i, [nw, nh]); doc.removePage(i + 1);
    const pos = r === 90 ? { x: 0, y: W, rotate: degrees(-90) } : r === 180 ? { x: W, y: H, rotate: degrees(180) } : { x: H, y: 0, rotate: degrees(90) };
    np.drawPage(emb, pos);
  }
}

export async function textToPng(text: string, sizePx: number, color: string): Promise<{ png: Bytes; w: number; h: number }> {
  const lines = text.split('\n'); const c = document.createElement('canvas'); const ctx = c.getContext('2d')!;
  const font = `${sizePx}px "Noto Sans Devanagari","Noto Nastaliq Urdu",Inter,sans-serif`; ctx.font = font;
  const w = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + 4, lh = Math.ceil(sizePx * 1.35);
  c.width = w; c.height = lh * lines.length; ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 2, i * lh + sizePx * 0.1));
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/png'));
  return { png: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
}

export async function applyEdits(bytes: Bytes, objs: EditObj[]): Promise<{ bytes: Bytes; redactPages: number[] }> {
  const doc = await load(bytes);
  await bakeRotation(doc, new Set(objs.map((o) => o.page)));
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const redactPages = new Set<number>();
  for (const o of objs) {
    const p: PDFPage = doc.getPage(o.page); const { width: W, height: H } = p.getSize();
    const X = (u: number) => u * W, Y = (v: number) => H - v * H;
    switch (o.kind) {
      case 'text': {
        const sz = o.size;
        if (isLatin(o.text)) {
          o.text.split('\n').forEach((line, i) => p.drawText(line, { x: X(o.x), y: Y(o.y) - sz * (i + 1) * 1.15 + sz * 0.15, size: sz, font, color: hex(o.color) }));
        } else { // Hindi/Urdu etc: render with system fonts to a transparent PNG (4x for sharpness)
          const r = await textToPng(o.text, sz * 4, o.color); const img = await doc.embedPng(r.png);
          p.drawImage(img, { x: X(o.x), y: Y(o.y) - r.h / 4, width: r.w / 4, height: r.h / 4 });
        }
        break;
      }
      case 'image': { const img = await doc.embedPng(o.png); p.drawImage(img, { x: X(o.x), y: Y(o.y + o.h), width: o.w * W, height: o.h * H }); break; }
      case 'rect': p.drawRectangle({ x: X(o.x), y: Y(o.y + o.h), width: o.w * W, height: o.h * H, borderColor: hex(o.color), borderWidth: 2 }); break;
      case 'ellipse': p.drawEllipse({ x: X(o.x + o.w / 2), y: Y(o.y + o.h / 2), xScale: o.w * W / 2, yScale: o.h * H / 2, borderColor: hex(o.color), borderWidth: 2 }); break;
      case 'highlight': p.drawRectangle({ x: X(o.x), y: Y(o.y + o.h), width: o.w * W, height: o.h * H, color: hex(o.color), opacity: 0.35, blendMode: BlendMode.Multiply }); break;
      case 'whiteout': p.drawRectangle({ x: X(o.x), y: Y(o.y + o.h), width: o.w * W, height: o.h * H, color: rgb(1, 1, 1) }); break;
      case 'redact': p.drawRectangle({ x: X(o.x), y: Y(o.y + o.h), width: o.w * W, height: o.h * H, color: rgb(0, 0, 0) }); redactPages.add(o.page); break;
      case 'draw': {
        if (o.points.length < 2) break;
        const d = o.points.map(([u, v], i) => `${i ? 'L' : 'M'}${(u * W).toFixed(2)} ${(v * H).toFixed(2)}`).join(' ');
        p.drawSvgPath(d, { x: 0, y: H, borderColor: hex(o.color), borderWidth: o.width }); break;
      }
      case 'note': {
        const x = X(o.x), y = Y(o.y);
        p.drawRectangle({ x, y: y - 16, width: 16, height: 16, color: rgb(1, 0.85, 0.3), borderColor: rgb(0.8, 0.6, 0), borderWidth: 1 });
        // Real PDF sticky-note annotation (shows in Acrobat / browsers' comment panels)
        const annot = doc.context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [x, y - 16, x + 16, y], Contents: PDFString.of(o.text), Name: 'Comment', C: [1, 0.85, 0.3], Open: false });
        const ref = doc.context.register(annot);
        const annots = p.node.lookup(PDFName.of('Annots'));
        if (annots && 'push' in (annots as any)) (annots as any).push(ref); else p.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
        break;
      }
    }
  }
  return { bytes: await doc.save(), redactPages: [...redactPages] };
}

/** Secure redaction: replace pages containing redaction boxes with flattened images, so hidden text is gone. */
export async function flattenPages(bytes: Bytes, pages: number[], dpi = 200): Promise<Bytes> {
  if (!pages.length) return bytes;
  const { openPdf, renderPage, canvasToBytes } = await import('./render');
  const pdfjsDoc = await openPdf(bytes);
  const doc = await PDFDocument.load(bytes);
  try {
    for (const i of pages) {
      const c = await renderPage(pdfjsDoc, i + 1, dpi / 72);
      const jpg = await canvasToBytes(c, 'image/jpeg', 0.9);
      const { width, height } = doc.getPage(i).getSize();
      const np = doc.insertPage(i, [width, height]); doc.removePage(i + 1);
      np.drawImage(await doc.embedJpg(jpg), { x: 0, y: 0, width, height });
    }
  } finally { await pdfjsDoc.destroy(); }
  // Also drop document-level metadata that may echo redacted content
  doc.setTitle(''); doc.setSubject(''); doc.setKeywords([]);
  return doc.save();
}
