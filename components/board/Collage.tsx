"use client";
// The collage layouts: photos cut into shapes, piled on top of each other, taped and tilted,
// with cut-out words. Pieces flow through hand-made "spreads", so it always looks designed.
import type { CSSProperties, ReactNode } from "react";
import type { BoardCard, OverlapLevel, ShapeId } from "@/lib/boardTheme";
import { CardFace, SHAPE_CLIP, heardCard, type Piece } from "./Looks";
import { NoteMark } from "./PhotoNote";
import { hiddenPart } from "@/lib/freeBoard";
import { TileMedia, labelOf, daysUntil, photoOf, type Item, sheetSize, heardTitle } from "./media";

type Label = "cut" | "ransom" | "strip";
type Tape = "top" | "tl" | "tr";
/** A place on a spread. The spread is 100 units wide and 125 tall; r is degrees; z is stacking. */
interface Slot { x: number; y: number; w: number; h: number; r: number; z: number; shape: ShapeId; tape?: Tape; label?: Label }
interface Spread { slots: Slot[]; title?: { x: number; y: number; w: number; r: number }; sticker?: { x: number; y: number } }

const SPREADS: Spread[] = [
  {
    slots: [
      { x: 3, y: 3, w: 56, h: 64, r: -2.5, z: 2, shape: "rect", tape: "top" },
      { x: 52, y: 7, w: 45, h: 50, r: 3.5, z: 3, shape: "polaroid" },
      { x: 4, y: 68, w: 50, h: 36, r: 2, z: 3, shape: "torn", label: "ransom" },
      { x: 57, y: 55, w: 39, h: 39, r: 0, z: 4, shape: "circle" },
      { x: 44, y: 89, w: 53, h: 33, r: -3, z: 2, shape: "round", tape: "tr" },
      { x: 7, y: 100, w: 32, h: 22, r: 6, z: 5, shape: "stamp" },
    ],
    title: { x: 18, y: 54, w: 50, r: -3 },
    sticker: { x: 1, y: 1 },
  },
  {
    slots: [
      { x: 2, y: 4, w: 44, h: 58, r: -4, z: 2, shape: "arch" },
      { x: 40, y: 2, w: 57, h: 50, r: 2, z: 3, shape: "round", tape: "tl", label: "strip" },
      { x: 5, y: 58, w: 42, h: 44, r: 3, z: 4, shape: "polaroid" },
      { x: 46, y: 49, w: 51, h: 41, r: -2, z: 3, shape: "torn", label: "cut" },
      { x: 70, y: 86, w: 27, h: 36, r: -5, z: 5, shape: "rect", tape: "top" },
      { x: 30, y: 95, w: 40, h: 26, r: 4, z: 4, shape: "pill" },
    ],
    sticker: { x: 2, y: 104 },
  },
  {
    slots: [
      { x: 3, y: 3, w: 94, h: 44, r: -1, z: 2, shape: "torn", label: "ransom" },
      { x: 4, y: 43, w: 38, h: 38, r: -5, z: 3, shape: "circle" },
      { x: 38, y: 45, w: 31, h: 44, r: 3, z: 4, shape: "polaroid" },
      { x: 66, y: 41, w: 31, h: 37, r: -3, z: 3, shape: "stamp" },
      { x: 3, y: 82, w: 50, h: 40, r: 2, z: 2, shape: "rect", tape: "tr", label: "cut" },
      { x: 50, y: 80, w: 47, h: 42, r: -2, z: 3, shape: "arch" },
    ],
  },
  {
    slots: [
      { x: 30, y: 2, w: 40, h: 40, r: 0, z: 3, shape: "burst" },
      { x: 2, y: 8, w: 38, h: 50, r: -3, z: 2, shape: "round", tape: "top" },
      { x: 62, y: 10, w: 36, h: 48, r: 4, z: 2, shape: "arch", label: "strip" },
      { x: 6, y: 52, w: 60, h: 42, r: 1.5, z: 4, shape: "rect", tape: "tl", label: "ransom" },
      { x: 60, y: 54, w: 37, h: 37, r: -4, z: 5, shape: "blob" },
      { x: 18, y: 90, w: 66, h: 32, r: -1.5, z: 3, shape: "torn", label: "cut" },
    ],
    sticker: { x: 84, y: 92 },
  },
];

/**
 * Spreads with something to read on them (a flow chart, a then-and-now): the first place is for that,
 * among the photos and on top of their edges, so it's one more piece of the collage and never covered.
 */
const SHEET_SPREADS: Spread[] = [
  {
    slots: [
      { x: 2, y: 49, w: 53, h: 62, r: -2, z: 6, shape: "rect", tape: "top" },
      { x: 43, y: 3, w: 54, h: 54, r: 2.5, z: 2, shape: "rect", tape: "top" },
      { x: 3, y: 5, w: 45, h: 49, r: -3.5, z: 3, shape: "polaroid" },
      { x: 49, y: 71, w: 49, h: 36, r: -2, z: 3, shape: "torn", label: "ransom" },
      { x: 55, y: 98, w: 35, h: 35, r: 0, z: 4, shape: "circle" },
      { x: 3, y: 102, w: 56, h: 33, r: 3, z: 2, shape: "round", tape: "tl" },
    ],
    title: { x: 56, y: 46, w: 43, r: 3 },
    sticker: { x: 84, y: 1 },
  },
  {
    slots: [
      { x: 2, y: 8, w: 56, h: 64, r: -2, z: 6, shape: "rect", tape: "top" },
      { x: 52, y: 2, w: 46, h: 52, r: 3, z: 2, shape: "arch" },
      { x: 55, y: 48, w: 42, h: 45, r: -3, z: 4, shape: "polaroid" },
      { x: 5, y: 66, w: 48, h: 42, r: 2.5, z: 3, shape: "rect", label: "cut" },
      { x: 42, y: 88, w: 55, h: 36, r: -2, z: 3, shape: "torn", label: "ransom" },
      { x: 7, y: 101, w: 32, h: 23, r: 5, z: 5, shape: "stamp" },
    ],
    sticker: { x: 83, y: 1 },
  },
  {
    slots: [
      { x: 41, y: 31, w: 57, h: 63, r: 1.5, z: 6, shape: "rect", tape: "tl" },
      { x: 2, y: 2, w: 62, h: 42, r: -2, z: 2, shape: "torn", label: "ransom" },
      { x: 60, y: 1, w: 37, h: 37, r: 0, z: 3, shape: "circle" },
      { x: 3, y: 41, w: 43, h: 47, r: -4, z: 4, shape: "polaroid" },
      { x: 2, y: 84, w: 50, h: 38, r: 2, z: 3, shape: "round", tape: "tr", label: "cut" },
      { x: 47, y: 87, w: 49, h: 35, r: -2, z: 2, shape: "rect", label: "cut" },
    ],
  },
];
/** Only small notes left (bookings, lists): pinned up close together, none covering another. */
const NOTES: Spread = {
  slots: [
    { x: 3, y: 4, w: 46, h: 36, r: -2, z: 2, shape: "rect", tape: "top" },
    { x: 51, y: 8, w: 45, h: 36, r: 2.5, z: 2, shape: "rect", tape: "top" },
    { x: 4, y: 43, w: 45, h: 36, r: 1.5, z: 2, shape: "rect", tape: "tr" },
    { x: 51, y: 47, w: 46, h: 36, r: -2, z: 2, shape: "rect", tape: "top" },
    { x: 3, y: 82, w: 46, h: 36, r: -1.5, z: 2, shape: "rect", tape: "top" },
    { x: 51, y: 86, w: 45, h: 36, r: 2, z: 2, shape: "rect", tape: "tl" },
  ],
};
const PER_SPREAD = 6;
const sheetOf = (p: Piece) => (p.kind === "item" ? sheetSize(p.item) : null);
/**
 * Shares the pieces out over the spreads. Photos keep their order. Charts and notes are dealt out
 * among them, first spread first, so they're never left in a group of their own while there are
 * photos to go around: at most one big thing to read on each spread, and up to about three small ones.
 */
export function intoSpreads(pieces: Piece[]): Piece[][] {
  const of = (k: "big" | "small" | null) => pieces.filter((p) => sheetOf(p) === k);
  const big = of("big"), small = of("small"), rest = of(null);
  const full = Math.max(1, Math.ceil(pieces.length / PER_SPREAD));
  if (!big.length && !small.length) return Array.from({ length: full }, (_, n) => rest.slice(n * PER_SPREAD, (n + 1) * PER_SPREAD));
  const n = Math.max(full, big.length, Math.min(Math.ceil(small.length / 3), rest.length));
  const out: Piece[][] = Array.from({ length: n }, (_, k) => (big[k] ? [big[k]] : []));
  const emptiest = () => out.reduce((a, b) => (b.length < a.length ? b : a));
  for (const p of small) emptiest().push(p);
  // Photos in order: each spread is filled up to an even share before the next one starts.
  let at = 0;
  out.forEach((g, k) => {
    const share = Math.ceil((pieces.length - out.slice(0, k).reduce((t, x) => t + x.length, 0)) / (n - k));
    while (g.length < share && at < rest.length) g.push(rest[at++]);
  });
  while (at < rest.length) emptiest().push(rest[at++]);
  return out;
}

/** How each layout re-cuts the shapes drawn in the spreads. */
const RECUT: Record<"layered" | "shapes" | "torn", Partial<Record<ShapeId, ShapeId>>> = {
  layered: {},
  shapes: { rect: "arch", round: "blob", torn: "circle", polaroid: "pill", stamp: "burst" },
  torn: { rect: "torn", round: "torn", circle: "torn", arch: "torn", pill: "torn", blob: "torn", burst: "stamp" },
};
const SQUARE: ShapeId[] = ["circle", "burst", "blob", "star", "heart"];
const BACKS = ["var(--b-accent)", "var(--b-pop1, #f1b5a0)", "var(--b-pop2, #9ec5e8)", "var(--b-ink)", "var(--b-pop3, #f4d35e)"];

const HAND = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Marker Felt", "Comic Sans MS", cursive';

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
}

/** A ripped edge, the same every visit for the same piece. */
function tornPath(id: string) {
  let h = hash(id) || 1;
  const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const pts: string[] = [];
  const n = 14;
  for (let k = 0; k <= n; k++) pts.push(`${((k / n) * 100).toFixed(1)}% ${(rnd() * 4).toFixed(1)}%`);
  for (let k = 1; k <= n; k++) pts.push(`${(100 - rnd() * 3.5).toFixed(1)}% ${((k / n) * 100).toFixed(1)}%`);
  for (let k = n - 1; k >= 0; k--) pts.push(`${((k / n) * 100).toFixed(1)}% ${(100 - rnd() * 4).toFixed(1)}%`);
  for (let k = n - 1; k >= 1; k--) pts.push(`${(rnd() * 3.5).toFixed(1)}% ${((k / n) * 100).toFixed(1)}%`);
  return `polygon(${pts.join(",")})`;
}

const BURST = (() => {
  const pts: string[] = [];
  const n = 28;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = k % 2 ? 43 : 50;
    pts.push(`${(50 + Math.cos(a) * rr).toFixed(1)}% ${(50 + Math.sin(a) * rr).toFixed(1)}%`);
  }
  return `polygon(${pts.join(",")})`;
})();

/** The words of a title as cut-out letters from different magazines. */
function Ransom({ text, style }: { text: string; style: CSSProperties }) {
  const words = text.split(/\s+/).filter(Boolean).slice(0, 6);
  return (
    <span className="cl-ransom" style={style}>
      {words.map((w, k) => <span key={k} className={`rw rw-${k % 4}`}>{w}</span>)}
    </span>
  );
}

export function Shape({ shape, id, children, back }: { shape: ShapeId; id: string; children: ReactNode; back?: string }) {
  const clip: CSSProperties = shape === "torn" ? { clipPath: tornPath(id) } : shape === "burst" ? { clipPath: BURST } : SHAPE_CLIP[shape] ?? {};
  return (
    <>
      {back && <span className={`cl-back sh-${shape}`} style={{ ...clip, background: back }} />}
      <span className={`cl-shape sh-${shape}`} style={clip}>{children}</span>
    </>
  );
}

interface Props {
  layout: "layered" | "shapes" | "torn";
  pieces: Piece[];
  photos: Record<string, string>;
  shapes: Record<string, ShapeId>;
  overlap: OverlapLevel;
  onOpen: (i: Item) => void;
  onCard: (c: BoardCard) => void;
  badge: (i: Item) => ReactNode;
  title: string;
  tagline: string;
  year: string;
}

type Rect = { x: number; y: number; w: number; h: number };
type Corner = "bl" | "tl" | "br" | "tr";
const hit = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
/** A box of size w x h in a corner of r, inset a little (sizes in spread units: about 4px each). */
function inCorner(r: Rect, c: Corner, w: number, h: number, inset: [number, number] = [2.4, 2.4]): Rect {
  return { x: c[1] === "l" ? r.x + inset[0] : r.x + r.w - inset[0] - w, y: c[0] === "t" ? r.y + inset[1] : r.y + r.h - inset[1] - h, w, h };
}
/** How far in from a corner text sits, so it stays on the photo in round shapes. */
function insetFor(shape: ShapeId, c: Corner, r: Rect): [number, number] {
  const round = shape === "circle" || shape === "burst" || shape === "blob" || shape === "star" || shape === "heart" || (shape === "arch" && c[0] === "t");
  if (round) return [r.w * 0.17, r.h * 0.17];
  if (shape === "pill") return r.w > r.h ? [r.h * 0.35, 2.4] : [2.4, r.w * 0.35];
  if (shape === "polaroid" || shape === "torn" || shape === "stamp") return [4, 4];
  return [2.4, 2.4];
}
/** CSS for a box placed by inCorner, as percentages of its piece. */
function cornerStyle(r: Rect, c: Corner, inset: [number, number]): CSSProperties {
  return { [c[1] === "l" ? "left" : "right"]: `${(inset[0] / r.w) * 100}%`, [c[0] === "t" ? "top" : "bottom"]: `${(inset[1] / r.h) * 100}%` };
}
/** How big a cut-out label will be, roughly, in spread units. */
function labelBox(kind: Label, text: string, r: Rect): { w: number; h: number } {
  const room = Math.max(10, r.w - 5);
  if (kind === "strip") return { w: Math.min(room, 6 + text.length * 2), h: 6 + text.length * 2 > room ? 9.5 : 6.5 };
  if (kind === "ransom") {
    const words = text.split(/\s+/).filter(Boolean).slice(0, 6);
    let rows = 1, line = 0;
    for (const wd of words) {
      const ww = 3 + wd.length * 2.1;
      if (line + ww > room && line > 0) { rows++; line = 0; }
      line += ww + 1;
    }
    return { w: rows > 1 ? room : Math.min(room, line), h: rows * 6.5 + 1 };
  }
  const full = 5 + text.length * 2;
  const lines = Math.min(2, Math.ceil(full / room));
  return { w: Math.min(room, full), h: 2.5 + lines * 4.6 };
}

/** A name short enough for two lines on the piece it sits on. */
const nameOn = (e: Placed) => (e.piece.kind === "item" ? labelOf(e.piece.item, Math.max(12, Math.min(28, Math.floor(e.rect.w * 0.8)))) : "");

interface Placed {
  piece: Piece;
  slot: Slot;
  rect: Rect;
  shape: ShapeId;
  rank: number;
  label?: Label;
  labelAt?: Corner;
  badgeAt?: Corner | null;
  /** Where the mark for its note goes. */
  markAt?: Corner;
  labelInset?: [number, number];
  badgeInset?: [number, number];
  caption: boolean;
}

export function CollageLayout({ layout, pieces, photos, shapes, overlap, onOpen, onCard, badge, title, tagline, year }: Props) {
  const spreads = intoSpreads(pieces);
  const spin = overlap === 0 ? 0.35 : overlap === 2 ? 1.7 : 1;
  const grow = overlap === 0 ? -0.09 : overlap === 2 ? 0.08 : 0;
  // Room left for tilts, so text is clear of a neighbour even when both are rotated.
  const pad = overlap === 0 ? 1.2 : overlap === 2 ? 3.2 : 2;
  const noPhotoOf = (p: Piece) => p.kind === "item" && !photoOf(p.item, photos) && p.item.cover?.kind !== "video";
  const isWords = (p: Piece) => (p.kind === "card" && p.card.kind !== "photo" && !(p.card.kind === "shape" && !p.card.text)) || noPhotoOf(p);
  return (
    <div className={`cl-board cl-${layout} ov-${overlap}`}>
      {spreads.map((group, si) => {
        const big = group.find((p) => sheetOf(p) === "big");
        const allNotes = si > 0 && group.every((p) => sheetOf(p) === "small");
        const sp = big ? SHEET_SPREADS[si % SHEET_SPREADS.length] : allNotes ? NOTES : SPREADS[si % SPREADS.length];
        const slots = sp.slots.slice(0, group.length);
        const titleLines = sp.title ? Math.min(3, Math.max(1, Math.ceil((title.length * 3.6) / (sp.title.w - 8)))) : 0;
        const titleRect: Rect | null = si === 0 && sp.title ? { x: sp.title.x, y: sp.title.y, w: sp.title.w, h: 14 + titleLines * 7.5 } : null;

        // 1. Words (your cards, ideas with no photo) go where nothing else lands on them.
        const assigned = new Array<Piece | null>(slots.length).fill(null);
        const wordSlots: Slot[] = [];
        const free = (k: number) => !assigned[k];
        if (big) { assigned[0] = big; wordSlots.push(slots[0]); }
        for (const p of group.filter((x) => x !== big && isWords(x))) {
          const clear = (k: number) => free(k) && !(titleRect && hit(slots[k], titleRect)) && !wordSlots.some((w) => hit(w, slots[k]));
          let k = slots.findIndex((_, n) => clear(n));
          if (k < 0) k = slots.findIndex((_, n) => free(n) && !(titleRect && hit(slots[n], titleRect)));
          if (k < 0) k = slots.findIndex((_, n) => free(n));
          assigned[k] = p;
          wordSlots.push(slots[k]);
        }
        for (const p of group.filter((x) => !isWords(x))) assigned[assigned.findIndex((x) => !x)] = p;

        // 2. Size, shape and stacking: photos, then polaroids, then words, then the title on top.
        const placed: Placed[] = slots.map((s, k) => {
          const p = assigned[k]!;
          const item = p.kind === "item" ? p.item : null;
          const card = p.kind === "card" ? p.card : null;
          const noPhoto = noPhotoOf(p);
          let shape: ShapeId = (item && shapes[item.id]) || (RECUT[layout][s.shape] ?? s.shape);
          if (card && card.kind === "shape") shape = card.shape ?? "circle";
          else if (card && card.kind !== "photo") shape = "rect";
          if (noPhoto && shape !== "circle" && shape !== "burst" && shape !== "blob") shape = layout === "torn" ? "torn" : sheetOf(p) && layout === "layered" ? "rect" : "round";
          let { x, y, w, h } = s;
          const dw = w * grow, dh = h * grow;
          x -= dw / 2; y -= dh / 2; w += dw; h += dh;
          // A booking or a list is a note, not a poster.
          if (sheetOf(p) === "small") {
            const sw = Math.min(w, big ? 38 : 44), sh = Math.min(h, 36);
            x += (w - sw) / 2; y += (h - sh) / 2; w = sw; h = sh;
          }
          if (SQUARE.includes(shape)) {
            const side = Math.min(w, h);
            x += (w - side) / 2; y += (h - side) / 2; w = h = side;
          }
          let label: Label | undefined = layout === "shapes" ? (s.label ? "strip" : undefined) : layout === "torn" && s.label ? "ransom" : s.label;
          if (label === "ransom" && (item?.title.length ?? 0) > 30) label = "cut";
          if (item?.section) label = "cut";
          if (!item || !item.title || noPhoto || shape === "polaroid") label = undefined;
          const rank = isWords(p) ? 20 + s.z : shape === "polaroid" ? 10 + s.z : s.z;
          return { piece: p, slot: s, rect: { x, y, w, h }, shape, rank, label, caption: !!item?.title && !noPhoto && shape === "polaroid" };
        });

        // Something to read that still lands on other words slides to the nearest clear spot; photos can sit under it.
        for (const e of placed) {
          if (!isWords(e.piece) || e.piece === big) continue;
          const others = [...placed.filter((o) => o !== e && isWords(o.piece)).map((o) => o.rect), ...(titleRect ? [titleRect] : [])];
          const clear = (r: Rect) => !others.some((o) => hit(r, o, 0.5));
          if (clear(e.rect)) continue;
          const seen = placed.filter((o) => !isWords(o.piece)).map((o) => o.rect);
          // How much of the worst-hit photo would be hidden.
          const hides = (r: Rect) => Math.max(0, ...seen.map((o) => (Math.max(0, Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x)) * Math.max(0, Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y))) / (o.w * o.h)));
          let best: Rect | null = null, far = Infinity;
          for (let y = 3; y <= 135; y += 2) for (let x = 2; x <= 98 - e.rect.w; x += 2) {
            const d = Math.hypot(x - e.rect.x, y - e.rect.y) + 90 * Math.max(0, hides({ ...e.rect, x, y }) - 0.3);
            if (d < far && clear({ ...e.rect, x, y })) { best = { ...e.rect, x, y }; far = d; }
          }
          if (best) e.rect = best;
        }

        // 3. Keep every piece of text clear: nothing on top of it, and no text on other text.
        const texts: Rect[] = [];
        const above = (me: Placed) => placed.filter((o) => o !== me && o.rank > me.rank).map((o) => o.rect);
        const clearOf = (r: Rect, me: Placed) => !above(me).some((o) => hit(r, o, pad)) && !(titleRect && hit(r, titleRect, pad)) && !texts.some((t) => hit(r, t, 0.5));
        // Fixed text first: your words, the title, polaroid captions.
        if (titleRect) texts.push(titleRect);
        for (const e of placed) if (isWords(e.piece)) texts.push(e.rect);
        for (const e of [...placed].sort((a, b) => b.rank - a.rank)) {
          if (!e.caption) continue;
          const cap = { x: e.rect.x, y: e.rect.y + e.rect.h * 0.8, w: e.rect.w, h: e.rect.h * 0.2 };
          const turned = (o: Placed) => ({ ...o.rect, r: o.slot.r * spin, tape: !!o.slot.tape && layout !== "shapes" });
          const front = placed.filter((o) => o !== e && o.rank > e.rank).map(turned);
          if (clearOf(cap, e) && hiddenPart(turned(e), 88, front) === 0) texts.push(cap);
          else {
            e.caption = false;
            // The name moves onto the photo instead, wherever it's clear.
            e.label = "cut";
          }
        }
        // Then labels and date badges, top pieces first, each in the first corner that's clear.
        for (const e of [...placed].sort((a, b) => b.rank - a.rank)) {
          const item = e.piece.kind === "item" ? e.piece.item : null;
          if (!item) continue;
          if (e.label) {
            const box = labelBox(e.label, nameOn(e), e.rect);
            const order: Corner[] = e.label === "strip" ? ["tl", "bl", "tr", "br"] : ["bl", "tl", "br", "tr"];
            const at = order.find((c) => clearOf(inCorner(e.rect, c, box.w, box.h, insetFor(e.shape, c, e.rect)), e));
            if (at) {
              e.labelAt = at;
              e.labelInset = insetFor(e.shape, at, e.rect);
              texts.push(inCorner(e.rect, at, box.w, box.h, e.labelInset));
            } else if (item.section) {
              // Not just the corners: a section's name goes anywhere on its photo that's clear.
              const free: [number, number][] = [];
              for (let y = e.rect.h - box.h - 3; y >= 3; y -= 2) for (let x = 3; x <= Math.max(3, e.rect.w - box.w - 3); x += 2) free.push([x, y]);
              const spot = free.find((n) => clearOf(inCorner(e.rect, "tl", box.w, box.h, n), e)) ?? [4, 4];
              e.labelAt = "tl";
              e.labelInset = spot;
              texts.push(inCorner(e.rect, "tl", box.w, box.h, spot));
            } else e.label = undefined;
          }
          const tried = item.state === "tried" || item.state === "ongoing";
          const dated = !tried && !!item.planDate && daysUntil(item.planDate) >= 0;
          if (tried || dated) {
            const [bw, bh] = tried ? [14, 14] : [25, 7.5];
            const at = (["tr", "tl", "br", "bl"] as Corner[]).find((c) => clearOf(inCorner(e.rect, c, bw, bh, insetFor(e.shape, c, e.rect)), e));
            e.badgeAt = at ?? null;
            if (at) {
              e.badgeInset = insetFor(e.shape, at, e.rect);
              texts.push(inCorner(e.rect, at, bw, bh, e.badgeInset));
            }
          }
        }
        // The mark for a note goes in a clear corner too, or the top left when there isn't one.
        for (const e of [...placed].sort((a, b) => b.rank - a.rank)) {
          if (!(e.piece.kind === "item" ? e.piece.item.noted : e.piece.noted)) continue;
          e.markAt = (["tl", "tr", "br", "bl"] as Corner[]).find((c) => clearOf(inCorner(e.rect, c, 6.5, 6.5, insetFor(e.shape, c, e.rect)), e)) ?? "tl";
          texts.push(inCorner(e.rect, e.markAt, 6.5, 6.5, insetFor(e.shape, e.markAt, e.rect)));
        }
        // A sticker only where it covers no text at all.
        const sticker = sp.sticker && group.length >= 4
          ? [sp.sticker, { x: 84, y: 2 }, { x: 1, y: 1 }].map((p) => ({ x: p.x, y: p.y, w: 15, h: 15 })).find((r) => !texts.some((t) => hit(r, t, 1)))
          : undefined;

        const bottom = Math.max(...placed.map((e) => e.rect.y + e.rect.h), titleRect ? titleRect.y + titleRect.h : 0) + 4;
        const pos = (r: Rect) => ({ left: `${r.x}%`, top: `${(r.y / bottom) * 100}%`, width: `${r.w}%`, height: `${(r.h / bottom) * 100}%` });
        return (
          <div key={si} className="cl-spread" style={{ aspectRatio: `100 / ${bottom}` }}>
            {placed.map((e, k) => {
              const p = e.piece;
              const style = { ...pos(e.rect), zIndex: e.rank, "--r": `${(e.slot.r * spin).toFixed(2)}deg` } as CSSProperties;
              const tape = e.slot.tape && layout !== "shapes" ? <span className={`cl-tape t-${e.slot.tape}`} /> : null;
              const mark = e.markAt && <span className="cl-mark" style={cornerStyle(e.rect, e.markAt, insetFor(e.shape, e.markAt, e.rect))}><NoteMark /></span>;
              if (p.kind === "card") {
                const card = p.card;
                return (
                  <button key={p.id} data-pid={p.id} className={`cl-slot cl-card ${card.kind === "photo" ? "" : "cl-words"}`} style={style} onClick={() => onCard(card)} aria-label={heardCard(p)}>
                    {card.kind === "photo" ? <Shape shape={e.shape} id={p.id}><CardFace card={card} /></Shape> : <CardFace card={card} />}
                    {mark}
                    {card.kind !== "shape" && tape}
                  </button>
                );
              }
              const i = p.item;
              const sheet = sheetOf(p), noPhoto = noPhotoOf(p) && !sheet;
              const back = layout === "shapes" ? BACKS[(si * 2 + k) % BACKS.length] : undefined;
              const b = e.badgeAt ? badge(i) : null;
              return (
                <button key={p.id} data-pid={p.id} className={`cl-slot s-${e.shape} ${noPhoto ? "cl-nophoto" : ""} ${sheet ? `cl-sheet ${sheet}` : ""}`} data-piece={sheet || i.own ? i.id : undefined} style={style} onClick={() => onOpen(i)} aria-label={heardTitle(i)}>
                  <Shape shape={e.shape} id={p.id} back={back}>
                    {noPhoto ? <span className="cl-wordtile"><b>{labelOf(i, 48)}</b></span> : <TileMedia i={i} photos={photos} large={e.rect.w * e.rect.h > 2000} />}
                    {e.shape === "polaroid" && <span className="cl-polcap" style={{ fontFamily: HAND }}>{e.caption ? labelOf(i) : ""}</span>}
                  </Shape>
                  {mark}
                  {b && <span className="cl-badge" style={cornerStyle(e.rect, e.badgeAt!, e.badgeInset!)}>{b}</span>}
                  {e.label === "cut" && <span className={`cl-cut ${k % 2 ? "dark" : "light"}`} style={cornerStyle(e.rect, e.labelAt!, e.labelInset!)}>{nameOn(e)}</span>}
                  {e.label === "strip" && <span className="cl-strip" style={cornerStyle(e.rect, e.labelAt!, e.labelInset!)}>{nameOn(e)}</span>}
                  {e.label === "ransom" && <Ransom text={nameOn(e)} style={{ ...cornerStyle(e.rect, e.labelAt!, e.labelInset!), maxWidth: `${((e.rect.w - 5) / e.rect.w) * 100}%`, justifyContent: e.labelAt![1] === "r" ? "flex-end" : "flex-start" }} />}
                  {tape}
                </button>
              );
            })}
            {titleRect && (
              <div className="cl-title" data-pid="__title" style={{ left: `${titleRect.x}%`, top: `${(titleRect.y / bottom) * 100}%`, width: `${titleRect.w}%`, minHeight: `${(titleRect.h / bottom) * 100}%`, "--r": `${sp.title!.r * Math.min(spin, 1)}deg` } as CSSProperties}>
                <small>{tagline || "This year"}</small>
                <b>{title}</b>
                {layout !== "shapes" && <span className="cl-tape t-top" />}
              </div>
            )}
            {sticker && (
              <span className="cl-sticker" style={{ left: `${sticker.x}%`, top: `${(sticker.y / bottom) * 100}%`, clipPath: BURST }} aria-hidden>
                {si === 0 ? year : si % 2 ? "Go" : "Yes"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
