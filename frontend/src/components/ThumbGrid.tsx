import { useEffect, useState } from 'react';
import { RotateCw, Trash2, Loader2 } from 'lucide-react';
import { thumbnails } from '../lib/render';
import type { Bytes } from '../lib/pdf';

export function usePdfThumbs(bytes: Bytes | null) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!bytes) { setThumbs([]); return; }
    const c = new AbortController(); setLoading(true); setErr(null);
    thumbnails(bytes, 150, c.signal).then((t) => !c.signal.aborted && setThumbs(t)).catch((e) => setErr(e.message)).finally(() => setLoading(false));
    return () => c.abort();
  }, [bytes]);
  return { thumbs, loading, err };
}

export interface PageItem { src: number; rot: number }

/** Interactive page grid: drag to reorder, click to select, per-page rotate/delete. */
export function ThumbGrid({ thumbs, items, setItems, selected, setSelected, allowRotate, allowDelete, loading }: {
  thumbs: string[]; items: PageItem[]; setItems?: (i: PageItem[]) => void; selected?: Set<number>; setSelected?: (s: Set<number>) => void;
  allowRotate?: boolean; allowDelete?: boolean; loading?: boolean;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  if (loading && !thumbs.length) return <p className="flex items-center gap-2 text-slate-500"><Loader2 className="animate-spin" size={16} />Rendering pages…</p>;
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
      {items.map((it, i) => {
        const sel = selected?.has(i);
        return (
          <div key={i} draggable={!!setItems}
            onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (drag === null || !setItems) return; const n = items.slice(); const [x] = n.splice(drag, 1); n.splice(i, 0, x); setItems(n); setDrag(null); }}
            onClick={() => { if (!setSelected || !selected) return; const s = new Set(selected); sel ? s.delete(i) : s.add(i); setSelected(s); }}
            className={`relative rounded-xl border-2 p-1.5 bg-white dark:bg-slate-900 cursor-pointer transition ${sel ? 'border-violet ring-2 ring-violet/30' : 'border-slate-200 dark:border-slate-800 hover:border-brand'}`}>
            <div className="aspect-[3/4] grid place-items-center overflow-hidden">
              {thumbs[it.src] ? <img src={thumbs[it.src]} alt={`Page ${it.src + 1}`} style={{ transform: `rotate(${it.rot}deg)` }} className="max-h-full max-w-full transition-transform shadow" /> : <Loader2 className="animate-spin text-slate-300" />}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="font-medium">{it.src + 1}</span>
              <span className="flex gap-1">
                {allowRotate && setItems && <button aria-label="Rotate page" onClick={(e) => { e.stopPropagation(); const n = items.slice(); n[i] = { ...it, rot: (it.rot + 90) % 360 }; setItems(n); }} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"><RotateCw size={14} /></button>}
                {allowDelete && setItems && <button aria-label="Delete page" onClick={(e) => { e.stopPropagation(); setItems(items.filter((_, k) => k !== i)); }} className="p-1 rounded hover:bg-red-50 text-red-600"><Trash2 size={14} /></button>}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
