// The maths behind arranging a board freely. Units are percent of the board's width, both ways.
import { FAR, type FreePos, type ShapeId } from "./boardTheme";

/** The board's name, placed like any other piece. */
export const TITLE_ID = "__title";
/** Not a piece: how wide the board was when it was arranged (in w, times 20 pixels). */
export const BOARD_ID = "__board";
export const freeWidth = (free: Record<string, FreePos>) => (free[BOARD_ID] ? free[BOARD_ID].w * 20 : 1000);
export const boardWidth = (px: number): FreePos => ({ x: 0, y: 0, w: Math.min(100, Math.max(6, px / 20)), r: 0, z: 0 });

export const SQUARE_SHAPES: ShapeId[] = ["circle", "burst", "blob", "star", "heart"];
export type FreeKind = "photo" | "section" | "shape" | "words" | "note" | "big";
const SIZE: Record<FreeKind, [number, number]> = { photo: [24, 29], section: [28, 32], shape: [16, 16], words: [26, 16], note: [24, 21], big: [34, 40] };

/** Where a piece goes before you've moved it: three loose columns, starting at `from`. */
export function freeDefault(kind: FreeKind, n: number, from: number, r: number): FreePos {
  const [w, h] = SIZE[kind], col = n % 3, row = Math.floor(n / 3);
  return { x: 3 + col * 32 + (30 - Math.min(30, w)) / 2, y: from + row * 42 + (col % 2) * 4, w, h, r: kind === "shape" ? 0 : Math.round(r * 6) / 10, z: n };
}

export interface Area { x: number; y: number; w: number; h: number }
const tallOf = (q: FreePos) => q.h ?? q.w * 1.25;
/** The rectangle around some pieces. */
function around(qs: FreePos[]): Area {
  let x = Infinity, y = Infinity, r = -Infinity, b = -Infinity;
  for (const q of qs) { x = Math.min(x, q.x); y = Math.min(y, q.y); r = Math.max(r, q.x + q.w); b = Math.max(b, q.y + tallOf(q)); }
  return { x, y, w: r - x, h: b - y };
}
/** Pieces closer than this belong together. */
const NEAR = 40;
/** The widest part of a board that can still be read when it opens. */
export const WIDEST = 160;
/**
 * A board has no edges, so this finds what to show first: the group of pieces around its name (or around
 * where it started). all: everything on it. home: that group. ids: what's in it. Null when it's empty.
 */
export function layOf(places: Record<string, FreePos>): { all: Area; home: Area; ids: Set<string> } | null {
  const list = Object.entries(places).filter(([k]) => k !== BOARD_ID);
  if (!list.length) return null;
  const off = (q: FreePos) => Math.hypot(q.x + q.w / 2 - 50, q.y + tallOf(q) / 2 - 30);
  const seed = list.find(([k]) => k === TITLE_ID) ?? list.reduce((a, b) => (off(b[1]) < off(a[1]) ? b : a));
  const ids = new Set([seed[0]]);
  let box = around([seed[1]]), rest = list.filter((x) => x !== seed);
  for (let grew = true; grew;) {
    grew = false;
    const out: typeof rest = [];
    for (const x of rest) {
      const q = x[1];
      if (q.x > box.x + box.w + NEAR || q.x + q.w < box.x - NEAR || q.y > box.y + box.h + NEAR || q.y + tallOf(q) < box.y - NEAR) { out.push(x); continue; }
      ids.add(x[0]);
      const r = Math.max(box.x + box.w, q.x + q.w), b = Math.max(box.y + box.h, q.y + tallOf(q));
      box = { x: Math.min(box.x, q.x), y: Math.min(box.y, q.y), w: 0, h: 0 };
      box.w = r - box.x; box.h = b - box.y;
      grew = true;
    }
    rest = out;
  }
  // The board's first page keeps its margins, so a board nobody stretched opens as it always has.
  const page = (a: Area): Area => {
    if (a.x > 100 || a.x + a.w < 0 || a.y > 100 || a.y + a.h < 0) return a;
    const x = Math.min(0, a.x), y = Math.min(0, a.y);
    return { x, y, w: Math.max(100, a.x + a.w) - x, h: Math.max(40, a.y + a.h + 4) - y };
  };
  const all = page(around(list.map(([, q]) => q)));
  let home = page(box);
  if (home.w > WIDEST) {
    const x = Math.max(home.x, Math.min(home.x + home.w - WIDEST, seed[1].x - 30)), y = Math.max(home.y, seed[1].y - 60);
    home = { x, y, w: WIDEST, h: home.y + home.h - y };
  }
  return { all, home, ids };
}
/** Keeps a place within what a phone can still draw. */
export const within = (v: number) => Math.min(FAR, Math.max(-FAR, v));

/** A section's places are kept under its own name: "travel.item". */
export const freeScope = (section: string) => section.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 64);

const cap = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Pulling the bottom right corner by dx, dy on screen. The top left corner stays where it is, even on a turned piece. */
export function pull(p: FreePos & { h: number }, dx: number, dy: number, square: boolean): FreePos {
  const a = (p.r * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  let w = cap(p.w + dx * cos + dy * sin, 5, 100), h = cap(p.h - dx * sin + dy * cos, 4, 160);
  if (square) w = h = cap(Math.max(w / p.w, h / p.h) * p.w, 5, 100);
  const gw = (w - p.w) / 2, gh = (h - p.h) / 2;
  const cx = p.x + p.w / 2 + gw * cos - gh * sin, cy = p.y + p.h / 2 + gw * sin + gh * cos;
  return { ...p, x: cx - w / 2, y: cy - h / 2, w, h };
}
/** The angle for a handle held at dx, dy from the middle of a piece. Sticks to straight. */
export function turnTo(dx: number, dy: number): number {
  let r = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (r > 180) r -= 360;
  const near = Math.round(r / 90) * 90;
  return Math.abs(r - near) < 4 ? near : Math.round(r);
}

/** Whether a piece covers a point on the board, counting its tilt and the tape along its top. */
export function covers(q: { x: number; y: number; w: number; h: number; r: number; tape?: boolean }, x: number, y: number): boolean {
  const a = (-q.r * Math.PI) / 180, dx = x - q.x - q.w / 2, dy = y - q.y - q.h / 2;
  const u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)), v = dx * Math.sin(a) + dy * Math.cos(a);
  return (u <= q.w / 2 && Math.abs(v) <= q.h / 2) || (!!q.tape && u <= Math.min(12, q.w * 0.17) && v < 0 && v >= -q.h / 2 - 2.5);
}

/** How much of a line of text on a piece is under the pieces in front, from 0 to 1. at: percent down the piece. */
export function hiddenPart(p: { x: number; y: number; w: number; h: number; r: number }, at: number, front: Parameters<typeof covers>[0][]): number {
  const a = (p.r * Math.PI) / 180;
  let n = 0;
  for (let i = 0; i <= 10; i++) for (const j of [-0.06, 0, 0.06]) {
    const dx = p.w * (0.15 + 0.07 * i - 0.5), dy = p.h * (at / 100 + j - 0.5);
    const x = p.x + p.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), y = p.y + p.h / 2 + dx * Math.sin(a) + dy * Math.cos(a);
    if (front.some((q) => covers(q, x, y))) n++;
  }
  return n / 33;
}

/** Where a name goes on a photo: the first of these heights (percent down the piece) that nothing in front covers. */
export function nameSpot(id: string, places: Record<string, FreePos>, spots = [86, 12, 50, 30, 68]): number {
  const box = (q: FreePos) => ({ ...q, h: q.h ?? q.w * 1.25, tape: q.t === 1 });
  const p = box(places[id]), front = Object.entries(places).filter(([k, q]) => k !== id && k !== BOARD_ID && q.z > p.z).map(([, q]) => box(q));
  const hidden = spots.map((at) => hiddenPart(p, at, front));
  return spots[hidden.indexOf(Math.min(...hidden))];
}

/** Letter size that fills a w by h box, in percent of the box's width. wide: how wide a letter is next to its height. */
export function typeSize(text: string, w: number, h: number, wide: number): number {
  const longest = Math.max(1, ...text.split(/\s+/).map((x) => x.length));
  const fit = Math.min(Math.sqrt((w * h * 0.72) / (Math.max(3, text.length) * wide * 1.15)), (w * 0.94) / (longest * wide), h * 0.7);
  return Math.round((fit / w) * 1000) / 10;
}
