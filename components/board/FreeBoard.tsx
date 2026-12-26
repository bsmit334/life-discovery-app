"use client";
// Your own arrangement: every photo, section, shape, note and the title sits where you put it.
// While arranging, tap a piece to pick it, drag to move it, pull its corner to resize and its top
// handle to turn it. Places are percentages of the board's width, so it scales to any screen. They can be
// below 0 or far past 100: the board has no edges, and a piece held at the side of the screen keeps going.
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import type { FreePos, ShapeId } from "@/lib/boardTheme";
import { SQUARE_SHAPES, TITLE_ID, freeDefault, layOf, nameSpot, pull, turnTo, typeSize, within, type Area } from "@/lib/freeBoard";
import { CardFace, heardCard, type Piece } from "./Looks";
import { NoteMark } from "./PhotoNote";
import { Shape } from "./Collage";
import { labelOf, TileMedia, heardTitle, photoOf, sheetSize, spokenTitle, tilt, type Item } from "./media";
import type { BoardCard } from "@/lib/boardTheme";

export type Free = Record<string, FreePos>;
export interface FreeHandle {
  places: () => Free;
  /** Everything on it, and the part to open on. */
  lay: () => { all: Area; home: Area } | null;
  /** Whether any piece is in this part of the board. */
  hits: (seen: Area) => boolean;
  /** The part on screen, so a big board only draws the pieces around it. */
  see: (seen: Area) => void;
}
/** Up to this many pieces are simply all drawn. */
const FEW = 40;
/** Past this many on screen at once, shadows cost more than they add. */
const CROWD = 90;
const meets = (q: FreePos, a: Area, spare = 0) => {
  const h = q.h ?? q.w * 1.25, d = Math.hypot(q.w, h) / 2, x = q.x + q.w / 2, y = q.y + h / 2;
  return x + d > a.x - spare && x - d < a.x + a.w + spare && y + d > a.y - spare && y - d < a.y + a.h + spare;
};
const PAGE: Area = { x: 0, y: 0, w: 100, h: 100 };

const kindOf = (p: Piece, photos: Record<string, string>) =>
  p.kind === "card" ? (p.card.kind === "photo" ? "photo" : p.card.kind === "shape" ? "shape" : "words")
    : sheetSize(p.item) === "big" ? "big" : sheetSize(p.item) ? "note" : p.item.section ? "section" : photoOf(p.item, photos) || p.item.cover?.kind === "video" ? "photo" : "words";

export default function FreeBoard({ pieces, photos, free, title, tagline, arranging, picked, onPick, onOpen, onCard, onTitle, onChange, badge, handle, scale = () => 1, onLand, pan, follow, area = PAGE, drawAll }: {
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
  /** Something new while not arranging: where it landed, in the middle of what you're looking at. */
  onLand?: (fresh: Free) => void;
  /** Moves the board under a piece held at the side of the screen. */
  pan?: (dx: number, dy: number) => void;
  /** Keeps a piece in view while the arrow keys move it. */
  follow?: (el: Element) => void;
  /** On a page instead of the big surface: the part to show, which sets its height. */
  area?: Area;
  /** On a page, nothing says which part is on screen, so everything is drawn. */
  drawAll?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<{ id: string; p: FreePos } | null>(null);
  const drag = useRef<{ id: string; mode: "move" | "size" | "turn"; sx: number; sy: number; from: FreePos; cx: number; cy: number; square: boolean; moved: boolean; at: { x: number; y: number } } | null>(null);
  const [win, setWin] = useState<Area | null>(null);
  const grabbed = useRef(false), pushing = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pushing.current), []);

  // Where everything is. Anything without a place yet gets one under what's already there.
  const places: Free = {};
  const ids = [...(title !== undefined ? [TITLE_ID] : []), ...pieces.map((p) => p.id)];
  const known = ids.filter((id) => free[id]);
  // Under the main group, not under something you put far away.
  const main = known.length ? layOf(Object.fromEntries(known.map((id) => [id, free[id]])))! : null;
  const floor = main ? Math.max(...[...main.ids].map((id) => free[id].y + (free[id].h ?? free[id].w * 1.25))) + 4 : 0;
  let n = 0;
  if (title !== undefined) places[TITLE_ID] = free[TITLE_ID] ?? { x: 4, y: known.length ? floor : 3, w: 38, h: 15, r: -1.5, z: 900 };
  const under = floor || (title !== undefined ? 22 : 3);
  for (const p of pieces) places[p.id] = free[p.id] ?? freeDefault(kindOf(p, photos), n++, under, tilt(p.id));
  if (live) places[live.id] = live.p;
  const heightOf = (q: FreePos) => q.h ?? q.w * 1.25;
  // Only what's on screen, and a screen around it, is drawn in full. The rest keeps its place, name and button.
  const big = !drawAll && pieces.length > FEW, shown = new Set(pieces.filter((p, k) => !big || p.id === picked || p.id === live?.id || (win ? meets(places[p.id], win) : k < FEW)).map((p) => p.id));

  useImperativeHandle(handle, () => ({
    places: () => places,
    lay: () => layOf(places),
    hits: (seen) => Object.values(places).some((q) => meets(q, seen)),
    see: (seen) => {
      if (!big) return;
      const spare = Math.max(seen.w, seen.h);
      setWin((w) => {
        const holds = w && seen.x - spare * 0.4 > w.x && seen.y - spare * 0.4 > w.y && seen.x + seen.w + spare * 0.4 < w.x + w.w && seen.y + seen.h + spare * 0.4 < w.y + w.h;
        return holds && w.w < (seen.w + spare * 2) * 2 ? w : { x: seen.x - spare, y: seen.y - spare, w: seen.w + spare * 2, h: seen.h + spare * 2 };
      });
    },
  }));

  // Something just added lands in the middle of what you're looking at, not at the bottom of the board.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set([...(before ?? []), ...ids]);
    // While you're only looking, your own words, shapes and plans land here. Saves arriving from elsewhere line up under the rest.
    const fresh = before && (onChange || onLand) ? pieces.filter((p) => !before.has(p.id) && !free[p.id] && (onChange || p.kind === "card" || p.item.piece)) : [];
    if (!fresh.length) return;
    const el = ref.current!, port = el.closest(".bc-port")?.getBoundingClientRect(), r = el.getBoundingClientRect();
    const mid = port ? { x: ((port.left + port.width / 2 - r.left) / r.width) * 100, y: ((port.top + port.height * 0.45 - r.top) / r.width) * 100 } : { x: 50, y: 30 };
    const top = Math.max(0, ...Object.values(places).map((q) => q.z));
    const next = { ...places };
    fresh.forEach((p, k) => {
      const d = places[p.id];
      next[p.id] = { ...d, x: within(mid.x - d.w / 2 + k * 5), y: within(mid.y - heightOf(d) / 2 + k * 5), z: top + 1 + k };
    });
    if (!onChange) return onLand!(Object.fromEntries(fresh.map((p) => [p.id, next[p.id]])));
    onChange(next);
    onPick?.(fresh[fresh.length - 1].id);
  }, [ids.join("|")]);

  const last = useRef<{ id: string; p: FreePos } | null>(null);
  const put = (id: string, p: FreePos) => onChange?.({ ...places, [id]: p });

  function grab(e: React.PointerEvent, id: string, mode: "move" | "size" | "turn", square = false) {
    if (!arranging || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    (e.currentTarget as HTMLElement).closest<HTMLElement>(".fb")?.focus({ preventScroll: true });
    grabbed.current = true;
    const q = places[id], box = ref.current!.getBoundingClientRect(), unit = box.width / 100;
    drag.current = { id, mode, sx: e.clientX, sy: e.clientY, from: q, cx: box.left + (q.x + q.w / 2) * unit, cy: box.top + (q.y + heightOf(q) / 2) * unit, square, moved: false, at: { x: e.clientX, y: e.clientY } };
    onPick?.(id);
  }
  /** Held at the side of the screen, the board moves along under the piece for as long as you hold it there. */
  function push() {
    pushing.current = 0;
    const d = drag.current, port = pan && d?.mode === "move" ? ref.current?.closest(".bc-port")?.getBoundingClientRect() : null;
    if (!d || !port) return;
    // Only towards the side you dragged it to, so picking up a piece that's already there doesn't set it off.
    const by = (at: number, from: number, to: number, before: number, after: number, gone: number) =>
      at < from + before && gone < -14 ? Math.min(1, (from + before - at) / before) : at > to - after && gone > 14 ? -Math.min(1, (at - to + after) / after) : 0;
    const x = by(d.at.x, port.left, port.right, 44, 44, d.at.x - d.sx) * 13, y = by(d.at.y, port.top, port.bottom, 60, 120, d.at.y - d.sy) * 13;
    if (!x && !y) return;
    pan!(x, y);
    d.sx += x; d.sy += y;
    place(d.at.x, d.at.y);
    pushing.current = requestAnimationFrame(push);
  }
  function moveTo(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    d.at = { x: e.clientX, y: e.clientY };
    place(e.clientX, e.clientY);
    if (!pushing.current) pushing.current = requestAnimationFrame(push);
  }
  function place(cx: number, cy: number) {
    const d = drag.current!;
    const px = cx - d.sx, py = cy - d.sy;
    if (!d.moved && Math.hypot(px, py) < 3) return;
    d.moved = true;
    const unit = (ref.current!.offsetWidth * scale()) / 100, dx = px / unit, dy = py / unit, q = d.from;
    const p = d.mode === "turn" ? { ...q, r: turnTo(cx - d.cx, cy - d.cy) }
      : d.mode === "size" ? pull({ ...q, h: heightOf(q) }, dx, dy, d.square)
      : { ...q, x: within(q.x + dx), y: within(q.y + dy) };
    last.current = { id: d.id, p };
    setLive({ id: d.id, p });
  }
  function end() {
    const d = drag.current;
    drag.current = null;
    cancelAnimationFrame(pushing.current);
    pushing.current = 0;
    if (d?.moved && last.current?.id === d.id) put(d.id, last.current.p);
    last.current = null;
    setLive(null);
  }
  function key(e: React.KeyboardEvent, id: string) {
    if (!arranging) return;
    const q = places[id], step = e.shiftKey ? 4 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (by) { const el = e.currentTarget; put(id, { ...q, x: within(q.x + by[0]), y: within(q.y + by[1]) }); requestAnimationFrame(() => requestAnimationFrame(() => follow?.(el))); }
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
    const style = { left: `${((q.x - area.x) / area.w) * 100}%`, top: `${((q.y - area.y) / area.h) * 100}%`, width: `${(q.w / area.w) * 100}%`, height: `${(h / area.h) * 100}%`, transform: `rotate(${q.r}deg)`, zIndex: on ? 99999 : Math.round(q.z) + 1 } as CSSProperties;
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
    <div ref={ref} className={`fb-board ${arranging ? "arranging" : ""} ${shown.size > CROWD ? "crowd" : ""}`} style={{ aspectRatio: `${area.w} / ${area.h}` }} onPointerMove={moveTo} onPointerUp={end} onPointerCancel={() => { drag.current = null; last.current = null; setLive(null); }}
      onPointerDownCapture={() => { grabbed.current = false; }} onClickCapture={(e) => { if (grabbed.current) e.stopPropagation(); }}>
      {title !== undefined && frame(TITLE_ID, title, () => onTitle?.(), (
        <span className="fb-title" style={{ "--fs": typeSize(title, places[TITLE_ID].w, heightOf(places[TITLE_ID]) * (tagline ? 0.66 : 0.9), 0.56) } as CSSProperties}>{tagline && <small>{tagline}</small>}<b>{title}</b></span>
      ), { cls: "is-title" })}
      {pieces.map((p) => {
        const q = places[p.id], h = heightOf(q);
        if (!shown.has(p.id)) return frame(p.id, p.kind === "item" ? spokenTitle(p.item) : p.card.text || "Your photo", () => (p.kind === "item" ? onOpen(p.item) : onCard(p.card)), null, { cls: "is-far" });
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
        const at = name && !bare && !sheet ? nameSpot(p.id, Object.fromEntries(Object.entries(places).filter(([, o]) => meets(o, { x: q.x, y: q.y, w: q.w, h }, 6)))) : 86;
        return frame(p.id, p.kind === "item" ? heardTitle(p.item) : heardCard(p), () => (item ? onOpen(item) : onCard(card!)), (
          <>
            <Shape shape={shape} id={p.id} back={q.b}>
              {bare ? <span className="cl-wordtile" style={{ "--fs": typeSize(name, q.w * 0.8, h * 0.76, 0.56) * 0.8 } as CSSProperties}><b>{name}</b></span>
                : item ? <TileMedia i={item} photos={photos} large={q.w > 34} /> : <CardFace card={card!} />}
              {shape === "polaroid" && <span className="cl-polcap">{at === 86 ? name : ""}</span>}
            </Shape>
            {name && !bare && !sheet && (shape !== "polaroid" || at !== 86) && <span className="fb-name" style={{ top: `${at}%` }}>{name}</span>}
            {b && <span className="fb-badge">{b}</span>}
            {(item ? item.noted : p.kind === "card" && p.noted) && <NoteMark />}
          </>
        ), { square: SQUARE_SHAPES.includes(shape), cls: sheet ? "is-sheet" : "", tape: q.t === 1, piece: !!item && (!!item.piece || !!item.own) });
      })}
    </div>
  );
}
