import { useState } from 'react';
import { Sparkles, Settings } from 'lucide-react';
import { extractText } from '../lib/render';
import { readBytes } from '../lib/files';
import { API_BASE } from '../lib/config';
import { Dropzone, FileList, PrimaryButton, inputCls } from '../components/ToolKit';
import type { ToolDef } from '../data/tools';

const TASK: Record<string, string> = { 'chat-with-pdf': 'chat', 'summarize-pdf': 'summarize', 'translate-pdf': 'translate', 'extract-info': 'extract', 'ai-compare': 'compare' };

export function AiTool({ tool, aiConfigured, serverAvailable }: { tool: ToolDef; aiConfigured: boolean; serverAvailable: boolean }) {
  const [files, setFiles] = useState<File[]>([]); const [q, setQ] = useState(''); const [target, setTarget] = useState('Hindi');
  const [answer, setAnswer] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!serverAvailable || !aiConfigured) return (
    <div className="rounded-2xl border-2 border-dashed border-violet/40 p-6 space-y-3">
      <p className="flex items-center gap-2 font-semibold text-violet"><Settings size={18} />AI Service Not Configured</p>
      <p className="text-sm text-slate-600 dark:text-slate-300">AI tools are optional and are switched off until the site owner adds an AI provider key on the server. All other tools keep working.</p>
      <ol className="text-sm list-decimal pl-5 space-y-1 text-slate-600 dark:text-slate-300">
        <li>On the server, set <code>AI_PROVIDER</code> (openai or anthropic or gemini), <code>AI_API_KEY</code> and optionally <code>AI_MODEL</code> in <code>backend/.env</code>.</li>
        <li>Restart the backend. Keys stay on the server and are never sent to browsers.</li>
        <li>Check Admin → Settings → AI to confirm the status shows “Configured”.</li>
      </ol>
    </div>
  );
  const need2 = tool.id === 'ai-compare';
  return (
    <div className="space-y-5">
      <p className="text-xs text-slate-500">For AI tools, the extracted text (not the file) is sent to the configured AI provider through our server. Don’t use AI tools for Aadhaar/PAN or other sensitive IDs.</p>
      <Dropzone accept={tool.accept} multiple={need2} compact={files.length > 0} onFiles={(f) => setFiles(need2 ? [...files, ...f].slice(0, 2) : [f[0]])} />
      {files.length > 0 && <FileList files={files} setFiles={setFiles} />}
      {tool.id === 'chat-with-pdf' && <textarea className={inputCls} rows={3} placeholder="Ask a question about this document…" value={q} onChange={(e) => setQ(e.target.value)} />}
      {tool.id === 'translate-pdf' && <input className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target language" />}
      <PrimaryButton disabled={busy || files.length < (need2 ? 2 : 1) || (tool.id === 'chat-with-pdf' && !q.trim())} onClick={async () => {
        setBusy(true); setErr(''); setAnswer('');
        try {
          const texts = await Promise.all(files.map(async (f) => (await extractText(await readBytes(f))).join('\n\n')));
          if (texts.every((x) => !x.trim())) throw new Error('No text layer found. Run OCR → Searchable PDF first.');
          const r = await fetch(`${API_BASE}/ai/${TASK[tool.id]}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts, question: q, targetLanguage: target }) });
          const j = await r.json(); if (!r.ok) throw new Error(j.error || 'AI request failed.');
          setAnswer(j.answer);
        } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
      }}><span className="inline-flex items-center gap-2"><Sparkles size={16} />{busy ? 'Working…' : 'Run'}</span></PrimaryButton>
      {err && <p className="text-red-600" role="alert">{err}</p>}
      {answer && <div className="rounded-xl border p-4 whitespace-pre-wrap text-sm dark:border-slate-800">{answer}</div>}
    </div>
  );
}
