import { useEffect, useRef, useState } from 'react';

export interface Crop { x: number; y: number; w: number; h: number } // in natural image pixels

/** Touch & mouse friendly cropper. aspect = w/h or undefined for free. */
export function Cropper({ img, aspect, crop, onChange }: { img: HTMLImageElement; aspect?: number; crop: Crop; onChange: (c: Crop) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const drag = useRef<{ mode: 'move' | 'resize'; sx: number; sy: number; c: Crop } | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(() => box.current && setScale(box.current.clientWidth / img.naturalWidth));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [img]);
  const clamp = (c: Crop): Crop => {
    const W = img.naturalWidth, H = img.naturalHeight;
    let { w, h } = c; w = Math.max(20, Math.min(w, W)); h = aspect ? w / aspect : Math.max(20, Math.min(h, H));
    if (h > H) { h = H; if (aspect) w = h * aspect; }
    return { x: Math.max(0, Math.min(c.x, W - w)), y: Math.max(0, Math.min(c.y, H - h)), w, h };
  };
  const onDown = (mode: 'move' | 'resize') => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, c: crop };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = (e.clientX - d.sx) / scale, dy = (e.clientY - d.sy) / scale;
    onChange(clamp(d.mode === 'move' ? { ...d.c, x: d.c.x + dx, y: d.c.y + dy } : { ...d.c, w: d.c.w + dx, h: d.c.h + dy }));
  };
  return (
    <div ref={box} className="relative select-none touch-none w-full max-w-xl mx-auto" onPointerMove={onMove} onPointerUp={() => (drag.current = null)}>
      <img src={img.src} alt="" className="w-full block" draggable={false} />
      <div className="absolute inset-0 bg-black/40 pointer-events-none" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${crop.x * scale}px ${crop.y * scale}px,${crop.x * scale}px ${(crop.y + crop.h) * scale}px,${(crop.x + crop.w) * scale}px ${(crop.y + crop.h) * scale}px,${(crop.x + crop.w) * scale}px ${crop.y * scale}px,${crop.x * scale}px ${crop.y * scale}px)` }} />
      <div onPointerDown={onDown('move')} className="absolute border-2 border-white shadow-[0_0_0_1px_#1455A0] cursor-move"
        style={{ left: crop.x * scale, top: crop.y * scale, width: crop.w * scale, height: crop.h * scale }}>
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="border border-white/30" />)}</div>
        <div onPointerDown={onDown('resize')} aria-label="Resize crop" className="absolute -right-3 -bottom-3 w-6 h-6 rounded-full bg-accent border-2 border-white cursor-nwse-resize" />
      </div>
    </div>
  );
}

export function initialCrop(img: HTMLImageElement, aspect?: number): Crop {
  const W = img.naturalWidth, H = img.naturalHeight;
  if (!aspect) return { x: W * 0.05, y: H * 0.05, w: W * 0.9, h: H * 0.9 };
  let w = W * 0.8, h = w / aspect; if (h > H * 0.9) { h = H * 0.9; w = h * aspect; }
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}
