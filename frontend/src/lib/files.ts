import JSZip from 'jszip';
import type { Bytes } from './pdf';

export interface OutFile { name: string; bytes: Bytes; mime: string }

declare global { interface Window { gptDesktop?: { isDesktop: boolean; saveFile: (n: string, d: Uint8Array) => Promise<{ saved: boolean; filePath?: string }> } } }

export async function download(name: string, bytes: Bytes | Blob, mime = 'application/octet-stream') {
  // Desktop app: native "Save as" dialog through the restricted IPC bridge.
  if (window.gptDesktop?.isDesktop) {
    const data = bytes instanceof Blob ? new Uint8Array(await bytes.arrayBuffer()) : bytes;
    await window.gptDesktop.saveFile(name, data); return;
  }
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadZip(files: OutFile[], zipName: string) {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const f of files) {
    let n = f.name, k = 1;
    while (used.has(n)) n = f.name.replace(/(\.\w+)?$/, `-${k++}$1`);
    used.add(n); zip.file(n, f.bytes);
  }
  download(zipName, await zip.generateAsync({ type: 'blob' }), 'application/zip');
}

export const readBytes = async (f: File): Promise<Bytes> => new Uint8Array(await f.arrayBuffer());
export const baseName = (n: string) => n.replace(/\.[^.]+$/, '');
export function fmtSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(2)} MB`;
}

export const MAX_FILE_MB = Number(import.meta.env?.VITE_MAX_FILE_MB ?? 100);

/** Validate by MIME, extension and magic bytes (does not trust the browser's type alone). */
export async function validateFile(f: File, accept: string[]): Promise<string | null> {
  if (f.size === 0) return `${f.name}: file is empty.`;
  if (f.size > MAX_FILE_MB * 1048576) return `${f.name}: larger than the ${MAX_FILE_MB} MB limit.`;
  const head = new Uint8Array(await f.slice(0, 12).arrayBuffer());
  const hex = Array.from(head.slice(0, 4)).map((b) => b.toString(16).padStart(2, '0')).join('');
  const kind =
    hex === '25504446' ? 'application/pdf' :
    hex.startsWith('ffd8ff') ? 'image/jpeg' :
    hex === '89504e47' ? 'image/png' :
    hex === '52494646' && String.fromCharCode(...head.slice(8, 12)) === 'WEBP' ? 'image/webp' :
    hex === '504b0304' ? 'application/zip' : // docx/xlsx/pptx
    hex === 'd0cf11e0' ? 'application/x-ole' : // doc/xls/ppt
    /\.html?$/i.test(f.name) ? 'text/html' : 'unknown';
  const ok = accept.some((a) =>
    a === kind ||
    (a === 'office' && (kind === 'application/zip' || kind === 'application/x-ole')) ||
    (a === 'image/*' && kind.startsWith('image/')));
  return ok ? null : `${f.name}: this file type isn't accepted by this tool.`;
}
