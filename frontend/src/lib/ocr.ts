/** OCR with Tesseract.js. Language data downloads once from the Tesseract CDN, then is cached by the browser. */
import type { Bytes } from './pdf';

export const OCR_LANGS = { eng: 'English', hin: 'Hindi', urd: 'Urdu' } as const;
export type OcrLang = keyof typeof OCR_LANGS;

/** Local engine + language files (bundled for offline/PWA/Electron). Falls back to the public CDN if not bundled. */
let opts: Promise<Record<string, unknown>> | null = null;
function workerOptions() {
  if (!opts) opts = (async () => {
    const base = new URL(import.meta.env.BASE_URL || '/', location.href).href;
    const local = await fetch(`${base}tessdata/eng.traineddata.gz`, { method: 'HEAD' }).then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html')).catch(() => false);
    return local ? { workerPath: `${base}tesseract/worker.min.js`, corePath: `${base}tesseract/`, langPath: `${base}tessdata`, workerBlobURL: false } : {};
  })();
  return opts;
}

export async function recognize(image: HTMLCanvasElement | Blob, langs: OcrLang[], onProgress?: (p: number) => void) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(langs.join('+'), 1, {
    ...(await workerOptions()),
    logger: (m: any) => { if (m.status === 'recognizing text' && onProgress) onProgress(m.progress); }
  });
  try {
    const { data } = await worker.recognize(image as any, {}, { text: true, pdf: false });
    return data.text as string;
  } finally { await worker.terminate(); }
}

/** Produce a searchable PDF page-by-page using Tesseract's PDF renderer, merged with pdf-lib. */
export async function searchablePdf(pages: HTMLCanvasElement[], langs: OcrLang[], onProgress?: (p: number) => void): Promise<Bytes> {
  const { createWorker } = await import('tesseract.js');
  const { PDFDocument } = await import('pdf-lib');
  const worker = await createWorker(langs.join('+'), 1, await workerOptions());
  const out = await PDFDocument.create();
  try {
    for (let i = 0; i < pages.length; i++) {
      const { data } = await worker.recognize(pages[i] as any, { pdfTitle: 'OCR' }, { pdf: true });
      const part = await PDFDocument.load(new Uint8Array(data.pdf as number[]));
      (await out.copyPages(part, part.getPageIndices())).forEach((p) => out.addPage(p));
      onProgress?.((i + 1) / pages.length);
    }
  } finally { await worker.terminate(); }
  return out.save();
}
