import { useState } from 'react';
import { extractText } from '../lib/render';
import { diffWords, type DiffPart } from '../lib/diff';
import { readBytes } from '../lib/files';
import { Dropzone, FileList, useJob, JobStatus, PrimaryButton } from '../components/ToolKit';
import type { ToolDef } from '../data/tools';
import { ToolError } from '../lib/pdf';

export function CompareTool({ tool }: { tool: ToolDef }) {
  const [files, setFiles] = useState<File[]>([]); const job = useJob();
  const [parts, setParts] = useState<DiffPart[] | null>(null);
  return (
    <div className="space-y-5">
      {files.length < 2 && <Dropzone accept={tool.accept} multiple compact={files.length > 0} onFiles={(f) => setFiles([...files, ...f].slice(0, 2))} />}
      {files.length > 0 && <FileList files={files} setFiles={setFiles} sortable />}
      <PrimaryButton disabled={files.length !== 2 || job.busy} onClick={() => job.run(async ({ progress }) => {
        const [a, b] = await Promise.all(files.map(async (f) => (await extractText(await readBytes(f))).join('\n\n')));
        progress(0.5, 'Comparing');
        if (!a.trim() && !b.trim()) throw new ToolError('Neither PDF has a text layer (scanned?). Run OCR → Searchable PDF first.');
        const d = diffWords(a, b); setParts(d);
        const added = d.filter((p) => p.type === 'add').length, removed = d.filter((p) => p.type === 'del').length;
        const report = `Compare: ${files[0].name} vs ${files[1].name}\nChanged blocks: +${added} / -${removed}\n\n` + d.map((p) => p.type === 'same' ? p.text : p.type === 'add' ? `[+${p.text}+]` : `[-${p.text}-]`).join('');
        return [{ name: 'comparison.txt', bytes: new TextEncoder().encode(report), mime: 'text/plain' }];
      })}>Compare</PrimaryButton>
      <JobStatus job={job} />
      {parts && <div className="rounded-xl border p-4 max-h-[60vh] overflow-auto text-sm whitespace-pre-wrap leading-relaxed dark:border-slate-800">
        {parts.every((p) => p.type === 'same') ? <p className="text-emerald-700 font-medium">No text differences found.</p> :
          parts.map((p, i) => <span key={i} className={p.type === 'add' ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200' : p.type === 'del' ? 'bg-red-100 text-red-900 line-through dark:bg-red-900/50 dark:text-red-200' : ''}>{p.text}</span>)}
      </div>}
    </div>
  );
}
