// Copies Tesseract worker + WASM core into public/tesseract so OCR runs without a CDN (PWA offline + Electron).
// Optionally downloads language data with: node scripts/copy-ocr-assets.mjs --langs eng,hin,urd
import fs from 'node:fs';
import path from 'node:path';
const pub = path.resolve('public');
const t = path.join(pub, 'tesseract'); fs.mkdirSync(t, { recursive: true });
fs.copyFileSync('node_modules/tesseract.js/dist/worker.min.js', path.join(t, 'worker.min.js'));
const core = 'node_modules/tesseract.js-core';
for (const f of fs.readdirSync(core)) if (/^tesseract-core.*\.(wasm|wasm\.js)$/.test(f)) fs.copyFileSync(path.join(core, f), path.join(t, f));
console.log('OCR engine copied to public/tesseract');
const i = process.argv.indexOf('--langs');
if (i > 0) {
  const td = path.join(pub, 'tessdata'); fs.mkdirSync(td, { recursive: true });
  for (const l of process.argv[i + 1].split(',')) {
    const url = `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`;
    const r = await fetch(url); if (!r.ok) { console.error(`Failed ${l}: ${r.status}`); continue; }
    fs.writeFileSync(path.join(td, `${l}.traineddata.gz`), Buffer.from(await r.arrayBuffer())); console.log(`Downloaded ${l}`);
  }
}
