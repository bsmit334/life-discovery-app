// The maths behind arranging a board freely. Units are percent of the board's width, both ways.
import type { FreePos, ShapeId } from "./boardTheme";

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

/** Where a name goes on a photo: the first of these heights (percent down the piece) that nothing in front covers. */
export function nameSpot(id: string, places: Record<string, FreePos>, spots = [86, 12, 50]): number {
  const p = places[id], h = p.h ?? p.w * 1.25, front = Object.entries(places).filter(([k, q]) => k !== id && k !== BOARD_ID && q.z > p.z);
  const hidden = (at: number) => {
    const y = p.y + (h * at) / 100, box = { l: p.x + p.w * 0.2, r: p.x + p.w * 0.8, t: y - h * 0.05, b: y + h * 0.05 };
    return front.reduce((n, [, q]) => n + Math.max(0, Math.min(box.r, q.x + q.w) - Math.max(box.l, q.x)) * Math.max(0, Math.min(box.b, q.y + (q.h ?? q.w * 1.25)) - Math.max(box.t, q.y)), 0);
  };
  return spots.reduce((best, at) => (hidden(at) < hidden(best) - 0.01 ? at : best), spots[0]);
}

/** Letter size that fills a w by h box, in percent of the box's width. wide: how wide a letter is next to its height. */
export function typeSize(text: string, w: number, h: number, wide: number): number {
  const longest = Math.max(1, ...text.split(/\s+/).map((x) => x.length));
  const fit = Math.min(Math.sqrt((w * h * 0.72) / (Math.max(3, text.length) * wide * 1.15)), (w * 0.94) / (longest * wide), h * 0.7);
  return Math.round((fit / w) * 1000) / 10;
}
