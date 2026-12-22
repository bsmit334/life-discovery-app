// The maths behind the full-screen Life Board: how wide to lay the board out so it fills the
// screen, and how it moves when you drag, scroll or pinch. Kept apart so the rules can be tested.
import { isCollageLayout } from "./boardTheme";

export interface View { x: number; y: number; s: number }
export interface Size { w: number; h: number }
/** Room kept clear around the board for the controls that float over it. */
export interface Room { top: number; right: number; bottom: number; left: number }

export const MAX_ZOOM = 3;
const CELL = 180;

export interface Laid { width: number; cols: number; vision: number; pinned: number; spreads: number }
/**
 * How wide to lay a board out so it's about the shape of the screen and a bit bigger.
 * squares: roughly how many small squares its pieces fill. blocks: when the board is only section
 * photos (each two squares wide), how many, so the last row isn't left with a hole in it.
 */
export function layBoard(layout: string, count: { squares: number; blocks?: number; pieces: number }, screen: Size): Laid {
  const shape = Math.min(2.4, Math.max(0.5, screen.w / Math.max(1, screen.h)));
  const want = Math.sqrt(Math.max(1, count.squares) * shape * 1.3);
  let cols = Math.min(16, Math.max(4, 2 * Math.round(want / 2)));
  if (count.blocks) {
    const across = [cols / 2, cols / 2 - 1, cols / 2 + 1].find((n) => n >= 2 && count.blocks! % n === 0);
    if (across) cols = across * 2;
  }
  const spreads = Math.max(1, Math.ceil(count.pieces / 7));
  const beside = Math.min(spreads, Math.max(1, Math.round(Math.sqrt(spreads * shape * 1.7))));
  const width = layout === "cover" ? (shape < 1 ? 600 : 900) : layout === "free" ? 1000 : isCollageLayout(layout) ? beside * 540 : cols * CELL;
  return { width, cols, vision: Math.max(6, Math.round(width / 75)), pinned: Math.max(2, Math.round(width / 215)), spreads: beside };
}

/** Small enough to see the whole board at once. */
export function fitAll(board: Size, screen: Size, room: Room): number {
  return Math.min(MAX_ZOOM, (screen.w - room.left - room.right) / Math.max(1, board.w), (screen.h - room.top - room.bottom) / Math.max(1, board.h));
}
export const minZoom = (board: Size, screen: Size, room: Room) => Math.min(1, fitAll(board, screen, room)) * 0.9;

/** Where the board opens: filling the screen, never so small it can't be read or so big it blurs. */
export function openView(board: Size, screen: Size, room: Room): View {
  const fill = Math.max((screen.w - room.left - room.right) / Math.max(1, board.w), (screen.h - room.top) / Math.max(1, board.h));
  // When fitting the width already fills most of the height, nothing is cut off at the side for the sake of a small gap.
  const across = (screen.w - room.left - room.right) / Math.max(1, board.w);
  const nearly = board.h * across >= (screen.h - room.top) * 0.7;
  const s = Math.min(1.6, Math.max(0.62, nearly ? across : fill));
  // From the top left, so its name can be read and the rest is there to find by dragging.
  return keepInside({ x: room.left, y: room.top, s }, board, screen, room);
}

/** Never lets the board get lost off screen: its edges stop at the edges of the screen, or it sits centred when it's smaller. */
export function keepInside(v: View, board: Size, screen: Size, room: Room): View {
  const axis = (at: number, len: number, full: number, before: number, after: number) => {
    const free = full - before - after;
    if (len <= free) return before + (free - len) / 2;
    return Math.min(before, Math.max(full - after - len, at));
  };
  return { s: v.s, x: axis(v.x, board.w * v.s, screen.w, room.left, room.right), y: axis(v.y, board.h * v.s, screen.h, room.top, room.bottom) };
}

/** Zoom while the point under your fingers or cursor stays put. */
export function zoomAt(v: View, factor: number, at: { x: number; y: number }, min: number): View {
  const s = Math.min(MAX_ZOOM, Math.max(min, v.s * factor));
  const k = s / v.s;
  return { s, x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k };
}

/** How far you've zoomed out past the whole board: enough to step back out of a section. */
export const steppedBack = (wanted: number, min: number) => wanted < min * 0.72;
/** The view that puts one piece (in board units) across the whole screen, where you land from when leaving its board. */
export function onPiece(piece: { x: number; y: number; w: number; h: number }, screen: Size): View {
  const s = Math.max(screen.w / Math.max(1, piece.w), screen.h / Math.max(1, piece.h));
  return { s, x: screen.w / 2 - (piece.x + piece.w / 2) * s, y: screen.h / 2 - (piece.y + piece.h / 2) * s };
}
