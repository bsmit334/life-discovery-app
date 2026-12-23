"use client";
// Your own arrangement: every photo, section, shape, note and the title sits where you put it.
// While arranging, tap a piece to pick it, drag to move it, pull its corner to resize and its top
// handle to turn it. Places are percentages of the board's width, so it scales to any screen.
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import type { FreePos, ShapeId } from "@/lib/boardTheme";
import { SQUARE_SHAPES, TITLE_ID, freeDefault, nameSpot, pull, turnTo, typeSize } from "@/lib/freeBoard";
import { CardFace, type Piece } from "./Looks";
import { Shape } from "./Collage";
import { labelOf, TileMedia, photoOf, sheetSize, spokenTitle, tilt, type Item } from "./media";
import type { BoardCard } from "@/lib/boardTheme";

export type Free = Record<string, FreePos>;
export interface FreeHandle { places: () => Free }

const kindOf = (p: Piece, photos: Record<string, string>) =>
  p.kind === "card" ? (p.card.kind === "photo" ? "photo" : p.card.kind === "shape" ? "shape" : "words")
    : sheetSize(p.item) === "big" ? "big" : sheetSize(p.item) ? "note" : p.item.section ? "section" : photoOf(p.item, photos) || p.item.cover?.kind === "video" ? "photo" : "words";

export default function FreeBoard({ pieces, photos, free, title, tagline, arranging, picked, onPick, onOpen, onCard, onTitle, onChange, badge, handle, scale = () => 1 }: {
  pieces: Piece[];
  photos: Record<string, string>;
  free: Free;
  /** The board's name is a piece too. Left out where the page already shows it. */
  title?: string; tagline?: string;
  arranging: boolean;
  picked?: string | null;
  onPick?: (id: string | null) => void;
  onOpen: (i: Item) => void;
  onCard: (c: BoardCard) => void;
  onTitle?: () => void;
  onChange?: (next: Free) => void;
  badge?: (i: Item) => ReactNode;
  handle?: Ref<FreeHandle>;
  /** How far the board is zoomed in, so a dragged piece keeps up with your finger. */
  scale?: () => number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<{ id: string; p: FreePos } | null>(null);
  const drag = useRef<{ id: string; mode: "move" | "size" | "turn"; sx: number; sy: number; from: FreePos; cx: number; cy: number; square: boolean; moved: boolean } | null>(null);

  // Where everything is. Anything without a place yet gets one under what's already there.
  const places: Free = {};
  const ids = [...(title !== undefined ? [TITLE_ID] : []), ...pieces.map((p) => p.id)];
  const known = ids.filter((id) => free[id]);
  const floor = known.length ? Math.max(...known.map((id) => free[id].y + (free[id].h ?? free[id].w * 1.25))) + 4 : 0;
  let n = 0;
  if (title !== undefined) places[TITLE_ID] = free[TITLE_ID] ?? { x: 4, y: known.length ? floor : 3, w: 38, h: 15, r: -1.5, z: 900 };
  const under = floor || (title !== undefined ? 22 : 3);
  for (const p of pieces) places[p.id] = free[p.id] ?? freeDefault(kindOf(p, photos), n++, under, tilt(p.id));
  if (live) places[live.id] = live.p;
  const heightOf = (q: FreePos) => q.h ?? q.w * 1.25;
  const tall = Math.max(arranging ? 90 : 40, ...Object.values(places).map((q) => q.y + heightOf(q))) + (arranging ? 40 : 4);

  useImperativeHandle(handle, () => ({ places: () => places }));

  // Something just added lands in the middle of what you're looking at, not at the bottom of the board.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(ids);
    const fresh = before && onChange ? pieces.filter((p) => !before.has(p.id) && !free[p.id]) : [];
    if (!fresh.length) return;
    const el = ref.current!, port = el.closest(".bc-port")?.getBoundingClientRect(), r = el.getBoundingClientRect();
    const mid = port ? { x: ((port.left + port.width / 2 - r.left) / r.width) * 100, y: ((port.top + port.height * 0.45 - r.top) / r.width) * 100 } : { x: 50, y: 30 };
    const top = Math.max(0, ...Object.values(places).map((q) => q.z));
    const next = { ...places };
    fresh.forEach((p, k) => {
      const d = places[p.id];
      next[p.id] = { ...d, x: Math.min(98 - d.w, Math.max(2, mid.x - d.w / 2 + k * 5)), y: Math.max(1, mid.y - heightOf(d) / 2 + k * 5), z: top + 1 + k };
    });
    onChange!(next);
    onPick?.(fresh[fresh.length - 1].id);
  }, [ids.join("|")]);

  const put = (id: string, p: FreePos) => onChange?.({ ...places, [id]: p });

  function grab(e: React.PointerEvent, id: string, mode: "move" | "size" | "turn", square = false) {
    if (!arranging || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).closest<HTMLElement>(".fb")?.focus({ preventScroll: true });
    const q = places[id], box = ref.current!.getBoundingClientRect(), unit = box.width / 100;
    drag.current = { id, mode, sx: e.clientX, sy: e.clientY, from: q, cx: box.left + (q.x + q.w / 2) * unit, cy: box.top + (q.y + heightOf(q) / 2) * unit, square, moved: false };
    onPick?.(id);
  }
  function moveTo(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const px = e.clientX - d.sx, py = e.clientY - d.sy;
    if (!d.moved && Math.hypot(px, py) < 3) return;
    d.moved = true;
    const unit = (ref.current!.offsetWidth * scale()) / 100, dx = px / unit, dy = py / unit, q = d.from;
    const p = d.mode === "turn" ? { ...q, r: turnTo(e.clientX - d.cx, e.clientY - d.cy) }
      : d.mode === "size" ? pull({ ...q, h: heightOf(q) }, dx, dy, d.square)
      : { ...q, x: Math.min(100 - q.w * 0.3, Math.max(-q.w * 0.7, q.x + dx)), y: Math.max(-heightOf(q) * 0.5, q.y + dy) };
    setLive({ id: d.id, p });
  }
  function end() {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && live) put(d.id, live.p);
    setLive(null);
  }
  function key(e: React.KeyboardEvent, id: string) {
    if (!arranging) return;
    const q = places[id], step = e.shiftKey ? 4 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (by) put(id, { ...q, x: q.x + by[0], y: Math.max(0, q.y + by[1]) });
    else if (e.key === "+" || e.key === "=") put(id, { ...q, w: q.w * 1.08, h: heightOf(q) * 1.08 });
    else if (e.key === "-") put(id, { ...q, w: Math.max(4, q.w / 1.08), h: Math.max(3, heightOf(q) / 1.08) });
    else if (e.key === "[" || e.key === "]") put(id, { ...q, r: q.r + (e.key === "]" ? 3 : -3) });
    else if (e.key === "Escape") onPick?.(null);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  function frame(id: string, label: string, open: () => void, body: ReactNode, o: { square?: boolean; cls?: string; tape?: boolean; piece?: boolean }) {
    const q = places[id], h = heightOf(q), on = arranging && picked === id;
    const style = { left: `${q.x}%`, top: `${(q.y / tall) * 100}%`, width: `${q.w}%`, height: `${(h / tall) * 100}%`, transform: `rotate(${q.r}deg)`, zIndex: on ? 99999 : Math.round(q.z) + 1 } as CSSProperties;
    const tape = o.tape && <span className="cl-tape t-top" />;
    return arranging ? (
      <div key={id} className={`fb ${o.cls ?? ""} ${on ? "on" : ""}`} style={style} data-piece-drag="" data-pid={id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${label}. Arrow keys move it, plus and minus resize it, square brackets turn it.`}
        onPointerDown={(e) => grab(e, id, "move")} onFocus={(e) => { if (e.target.matches(":focus-visible")) onPick?.(id); }} onKeyDown={(e) => key(e, id)}>
        {body}{tape}
        {on && <><i className="fb-ring" /><i className="fb-turn" onPointerDown={(e) => grab(e, id, "turn")} /><i className="fb-size" onPointerDown={(e) => grab(e, id, "size", o.square)} /></>}
      </div>
    ) : (
      <button key={id} className={`fb ${o.cls ?? ""}`} style={style} data-pid={id} data-piece={o.piece ? id : undefined} onClick={open} aria-label={label}>{body}{tape}</button>
    );
  }

  return (
    <div ref={ref} className={`fb-board ${arranging ? "arranging" : ""}`} style={{ aspectRatio: `100 / ${tall}` }} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={() => { drag.current = null; setLive(null); }}
      onPointerDown={(e) => { if (arranging && e.target === e.currentTarget) onPick?.(null); }}>
      {title !== undefined && frame(TITLE_ID, title, () => onTitle?.(), (
        <span className="fb-title" style={{ "--fs": typeSize(title, places[TITLE_ID].w, heightOf(places[TITLE_ID]) * (tagline ? 0.66 : 0.9), 0.56) } as CSSProperties}>{tagline && <small>{tagline}</small>}<b>{title}</b></span>
      ), { cls: "is-title" })}
      {pieces.map((p) => {
        const q = places[p.id], h = heightOf(q);
        if (p.kind === "card" && p.card.kind !== "photo") {
          const c = p.card, shape = c.kind === "shape";
          const fs = typeSize(c.text || "x", q.w * (shape ? 0.72 : 0.9), h * (shape ? 0.62 : 0.84), c.kind === "big" || c.kind === "statement" || c.kind === "label" || shape ? 0.72 : 0.52) * (shape ? 0.72 : 0.9);
          return frame(p.id, c.text || "Shape", () => onCard(c), <span className="fb-card" style={{ "--fs": fs } as CSSProperties}><CardFace card={c} /></span>, { square: shape && SQUARE_SHAPES.includes(c.shape ?? "circle"), cls: "is-card" });
        }
        const item = p.kind === "item" ? p.item : null, card = p.kind === "card" ? p.card : null, sheet = item ? sheetSize(item) : null;
        const shape: ShapeId = q.s ?? (sheet ? "rect" : item?.section ? "round" : "polaroid");
        const bare = !!item && !sheet && !photoOf(item, photos) && item.cover?.kind !== "video";
        const name = item ? labelOf(item, bare || sheet ? 48 : undefined) : "";
        const b = item && badge?.(item);
        const at = name && !bare && !sheet ? nameSpot(p.id, places) : 86;
        return frame(p.id, item ? spokenTitle(item) : card?.text || "Your photo", () => (item ? onOpen(item) : onCard(card!)), (
          <>
            <Shape shape={shape} id={p.id} back={q.b}>
              {bare ? <span className="cl-wordtile" style={{ "--fs": typeSize(name, q.w * 0.8, h * 0.76, 0.56) * 0.8 } as CSSProperties}><b>{name}</b></span>
                : item ? <TileMedia i={item} photos={photos} large={q.w > 34} /> : <CardFace card={card!} />}
              {shape === "polaroid" && <span className="cl-polcap">{at === 86 ? name : ""}</span>}
            </Shape>
            {name && !bare && !sheet && (shape !== "polaroid" || at !== 86) && <span className="fb-name" style={{ top: `${at}%` }}>{name}</span>}
            {b && <span className="fb-badge">{b}</span>}
          </>
        ), { square: SQUARE_SHAPES.includes(shape), cls: sheet ? "is-sheet" : "", tape: q.t === 1, piece: !!item && (!!item.piece || !!item.own) });
      })}
    </div>
  );
}
