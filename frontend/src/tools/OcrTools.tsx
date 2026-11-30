import { useState } from 'react';
import { OCR_LANGS, recognize, searchablePdf, type OcrLang } from '../lib/ocr';
import { openPdf, renderPage } from '../lib/render';
import { readBytes, baseName, fmtSize } from '../lib/files';
import { Dropzone, useJob, JobStatus, PrimaryButton, ResetButton } from '../components/ToolKit';
import type { ToolDef } from '../data/tools';
import { useApp } from '../i18n';
import { ToolError } from '../lib/pdf';

export function OcrTool({ tool }: { tool: ToolDef }) {
  const [file, setFile] = useState<File | null>(null); const job = useJob(); const { t } = useApp();
  const [langs, setLangs] = useState<OcrLang[]>(['eng']); const [text, setText] = useState('');
  const toggle = (l: OcrLang) => setLangs(langs.includes(l) ? langs.filter((x) => x !== l) : [...langs, l]);
  if (!file) return <Dropzone accept={tool.accept} onFiles={(f) => setFile(f[0])} />;
  return (
    <div className="space-y-5">
      <div className="flex justify-between text-sm"><b className="truncate">{file.name} · {fmtSize(file.size)}</b><ResetButton onClick={() => { setFile(null); setText(''); job.reset(); }} /></div>
      <fieldset className="flex flex-wrap gap-3 text-sm"><legend className="font-medium mb-1">Languages</legend>
        {(Object.keys(OCR_LANGS) as OcrLang[]).map((l) => <label key={l} className="flex items-center gap-1"><input type="checkbox" checked={langs.includes(l)} onChange={() => toggle(l)} />{OCR_LANGS[l]}</label>)}
      </fieldset>
      <p className="text-xs text-slate-500">OCR runs on your device. The first use of each language downloads its language model (about 2–15 MB) once; after that it works offline.</p>
      <PrimaryButton disabled={!langs.length || job.busy} onClick={() => job.run(async ({ progress, signal }) => {
        if (!navigator.onLine) progress(0, 'Offline: using cached language data if available');
        const name = baseName(file.name);
        if (tool.id === 'image-to-text') {
          const txt = await recognize(file, langs, (p) => progress(p, 'Reading text'));
          if (!txt.trim()) throw new ToolError('No text was detected in this image.');
          setText(txt); return [{ name: `${name}.txt`, bytes: new TextEncoder().encode(txt), mime: 'text/plain' }];
        }
        const doc = await openPdf(await readBytes(file)); const canvases: HTMLCanvasElement[] = [];
        try { for (let i = 1; i <= doc.numPages; i++) { if (signal.aborted) throw new ToolError('Cancelled.'); canvases.push(await renderPage(doc, i, 300 / 72)); progress(i / doc.numPages * 0.2, `Rendering page ${i}`); } }
        finally { await doc.destroy(); }
        if (tool.id === 'searchable-pdf') {
          const pdf = await searchablePdf(canvases, langs, (p) => progress(0.2 + p * 0.8, 'Recognising text'));
          return [{ name: `${name}-searchable.pdf`, bytes: pdf, mime: 'application/pdf' }];
        }
        let all = '';
        for (let i = 0; i < canvases.length; i++) {
          all += `--- Page ${i + 1} ---\n` + (await recognize(canvases[i], langs, (p) => progress(0.2 + ((i + p) / canvases.length) * 0.8, `OCR page ${i + 1} of ${canvases.length}`))) + '\n';
        }
        if (!all.replace(/--- Page \d+ ---/g, '').trim()) throw new ToolError('No text was detected.');
        setText(all); return [{ name: `${name}-ocr.txt`, bytes: new TextEncoder().encode(all), mime: 'text/plain' }];
      })}>{t('process')}</PrimaryButton>
      <JobStatus job={job} />
      {text && <textarea readOnly value={text} className="w-full h-72 rounded-xl border p-3 font-mono text-sm dark:bg-slate-900 dark:border-slate-800" dir="auto" />}
    </div>
  );
}
