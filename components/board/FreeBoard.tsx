"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "../Icon";
import { sheetSize, spokenTitle, tilt, type Item } from "./media";
import type { FreePos } from "@/lib/boardTheme";

const ASPECT = 1.25; // tile height = width x 1.25 (photo plus caption)

/** Where a tile goes the first time, before you move it: a loose, slightly tilted grid. */
export function defaultPos(id: string, n: number, cols: number): FreePos {
  const col = n % cols;
  const row = Math.floor(n / cols);
  const w = Math.min(30, 88 / cols);
  const gap = (100 - cols * w) / (cols + 1);
  return { x: gap + col * (w + gap), y: 3 + row * (w * ASPECT + 6) + (col % 2) * 5, w, r: tilt(id), z: n };
}

/**
 * Freeform board: every tile sits where you put it. While arranging, drag a tile to move it,
 * drag its corner to resize, and use its buttons to tilt it or bring it to the front.
 * Positions are stored as percentages of the board's width, so it scales on any screen.
 */
export default function FreeBoard({
  items, free, arranging, onOpen, onChange, media, caption, scale = () => 1,
}: {
  /** How far the board is zoomed in, so a dragged tile keeps up with your finger. */
  scale?: () => number;
  items: Item[];
  free: Record<string, FreePos>;
  arranging: boolean;
  onOpen: (i: Item) => void;
  onChange: (next: Record<string, FreePos>) => void;
  media: (i: Item) => ReactNode;
  caption: (i: Item) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [live, setLive] = useState<Record<string, FreePos>>({});
  const drag = useRef<{ id: string; mode: "move" | "size"; sx: number; sy: number; start: FreePos } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width || 1000));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = width < 520 ? 2 : width < 900 ? 3 : 4;
  const pos = (i: Item, n: number): FreePos => live[i.id] ?? free[i.id] ?? defaultPos(i.id, n, cols);
  const all = items.map((i, n) => ({ i, p: pos(i, n) }));
  const height = Math.max(520, ...all.map(({ p }) => ((p.y + p.w * ASPECT + 4) * width) / 100));
  const topZ = Math.max(0, ...all.map(({ p }) => p.z));

  function commit(id: string, p: FreePos) {
    const next: Record<string, FreePos> = {};
    all.forEach(({ i, p: q }) => (next[i.id] = q)); // pin every tile so nothing reflows later
    next[id] = p;
    setLive({});
    onChange(next);
  }

  function start(e: React.PointerEvent, id: string, mode: "move" | "size", p: FreePos) {
    if (!arranging) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { id, mode, sx: e.clientX, sy: e.clientY, start: p };
  }
  function moveTo(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = ((e.clientX - d.sx) / scale() / width) * 100;
    const dy = ((e.clientY - d.sy) / scale() / width) * 100;
    const s = d.start;
    const p = d.mode === "move"
      ? { ...s, x: Math.min(100 - s.w / 2, Math.max(-s.w / 2, s.x + dx)), y: Math.max(0, s.y + dy) }
      : { ...s, w: Math.min(70, Math.max(10, s.w + dx)) };
    setLive({ [d.id]: p });
  }
  function end() {
    const d = drag.current;
    drag.current = null;
    if (d && live[d.id]) commit(d.id, live[d.id]);
  }

  return (
    <div ref={ref} className={`freeboard ${arranging ? "arranging" : ""}`} style={{ height }} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={end}>
      {all.map(({ i, p }) => {
        const style = { left: `${p.x}%`, top: `${(p.y * width) / 100}px`, width: `${p.w}%`, transform: `rotate(${p.r}deg)`, zIndex: drag.current?.id === i.id ? 99999 : p.z + 1 };
        return (
          <div key={i.id} className={`ftile ${sheetSize(i) ? "is-piece" : ""} ${i.own ? "is-own" : ""}`} data-piece={i.piece || i.own ? i.id : undefined} data-piece-drag={arranging ? "" : undefined} style={style} onPointerDown={(e) => start(e, i.id, "move", p)}>
            <button className="ftile-card" onClick={() => !arranging && onOpen(i)} aria-label={spokenTitle(i)} tabIndex={arranging ? -1 : 0}>
              <div className="ftile-media">{media(i)}</div>
              {caption(i)}
            </button>
            {arranging && (
              <>
                <div className="ftile-tools" onPointerDown={(e) => e.stopPropagation()}>
                  <button onClick={() => commit(i.id, { ...p, r: Math.max(-45, p.r - 4) })} aria-label="Tilt left"><Icon name="left" size={14} /></button>
                  <button onClick={() => commit(i.id, { ...p, r: 0 })} aria-label="Straighten">0°</button>
                  <button onClick={() => commit(i.id, { ...p, r: Math.min(45, p.r + 4) })} aria-label="Tilt right"><Icon name="right" size={14} /></button>
                  <button onClick={() => commit(i.id, { ...p, z: topZ + 1 })} aria-label="Bring to front">Front</button>
                </div>
                <span className="ftile-size" onPointerDown={(e) => start(e, i.id, "size", p)} aria-label="Drag to resize" role="slider" aria-valuenow={Math.round(p.w)} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
