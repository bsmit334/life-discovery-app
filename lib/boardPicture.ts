// A picture of your board to post in other apps (Instagram, TikTok, Snapchat...), with Lively's name on it.
// This file picks what goes in it and where. app/api/board/picture draws it.
// It starts from what visitors would see (forVisitors), so notes, dates, places and plans can't get in,
// and your own photos only do on a board where you chose to show them (style.pics).
import { previewBoard, reach, type SharedBoard, type SharedBoardTile } from "./boards";
import { photoSrc } from "./albums";
import { getBoardStyle } from "./boardStyle";
import { db } from "./db";
import { AppError } from "./errors";
import { BOARD_ID, SQUARE_SHAPES, TITLE_ID, WIDEST, layOf } from "./freeBoard";
import { photoOf } from "./growth";
import { SECTION_PHOTOS, sectionPhoto } from "./photos";
import { familyOf, placesIn } from "./boardView";
import { shortName } from "./shortName";
import { ownsPath, publicUrl } from "./storage";
import { BOARD_THEMES, REELS_KEY, SECTION_PRESETS, arrange, contrast, isDark, sectionTileId, weave, type BoardCard, type BoardLayoutId, type BoardStyle, type FreePos, type ShapeId } from "./boardTheme";
import { CATEGORY_LABELS, type Category } from "./types";

export const PICTURE_SIZE = {
  // Instagram covers the top and bottom of a story with its own buttons, so words stay out of both.
  story: { w: 1080, h: 1920, top: 236, board: 1080, max: 9 },
  post: { w: 1080, h: 1350, top: 64, board: 900, max: 7 },
} as const;
export type PictureFormat = keyof typeof PICTURE_SIZE;

export interface PicturePiece { id: string; label: string; photo?: string; card?: BoardCard; shape?: ShapeId }
export interface PictureLook { bg: string; ink: string; accent: string; card: string; photo?: string; layout: BoardLayoutId }
export interface BoardPicture { title: string; tagline: string; look: PictureLook; pieces: PicturePiece[]; free: Record<string, FreePos> }

/**
 * Photos that may leave Lively in a picture: your own uploads and the free stock photos. A business's photo or
 * another member's post needs a credit or a yes, and a pasted link could point anywhere, so those show as words.
 */
export function mayPost(url: string | null | undefined, userId: string): url is string {
  if (!url) return false;
  if (/^https:\/\/images\.unsplash\.com\/photo-[\w-]+(\?|$)/.test(url)) return true;
  const mine = publicUrl("");
  return url.startsWith(mine) && ownsPath(userId, url.slice(mine.length));
}

export function pictureLook(s: BoardStyle, userId: string): PictureLook {
  const t = BOARD_THEMES[s.theme], bg = s.bgColor ?? t.bg;
  const readable = (c: string) => contrast(c, bg) >= 3;
  const plain = ["#14211b", "#ffffff", "#000000"].find((c) => contrast(c, bg) >= 4.5) ?? "#000000";
  const ink = s.inkColor && readable(s.inkColor) ? s.inkColor : s.bgColor ? plain : t.ink;
  return {
    bg, ink, layout: s.layout, accent: s.accentColor ?? (s.bgColor ? (isDark(bg) ? "#c5dc58" : "#164a3a") : t.accent), card: s.paperColor ?? (s.bgColor ? (isDark(bg) ? "#1e2a25" : "#ffffff") : t.card),
    ...(mayPost(s.bgPhoto, userId) ? { photo: s.bgPhoto } : {}),
  };
}

/** Everything that could go in the picture, in the board's own order. */
export function pictureFrom(board: SharedBoard, userId: string): BoardPicture {
  const s = board.style;
  const ok = (...urls: (string | null | undefined)[]) => urls.find((u) => mayPost(u, userId)) ?? undefined;
  const tilePhoto = (t: SharedBoardTile) => ok(s.photos[t.id], t.cover?.kind === "image" ? t.cover.url : t.cover?.still, photoOf(t.activity));
  const conf = (k: string) => s.sections.find((x) => x.key === k);
  const name = (k: string) => conf(k)?.name ?? SECTION_PRESETS.find((x) => x.key === k)?.name ?? CATEGORY_LABELS[k as Category] ?? k.replace(/^./, (c) => c.toUpperCase());
  const top = board.folders.filter((k) => k !== REELS_KEY && !conf(k)?.parent);
  const tucked = new Set(s.showAll ? [] : top.flatMap((k) => [...familyOf(s.sections, k)]));
  const mineIn = (family: Set<string>) => { const p = board.mine.find((x) => family.has(x.section)); return p && photoSrc(p.id, "full"); };
  const folders = top.map((k): PicturePiece => {
    const id = sectionTileId(k), family = familyOf(s.sections, k);
    return { id, label: name(k), shape: s.shapes[id], photo: ok(s.photos[id], conf(k)?.cover) ?? mineIn(family) ?? ok(SECTION_PHOTOS[k], ...board.tiles.filter((t) => family.has(t.theme)).map(tilePhoto), sectionPhoto(k, name(k))) };
  });
  const tiles = arrange(board.tiles, s.order).filter((t) => !tucked.has(t.theme)).map((t): PicturePiece => ({ id: t.id, label: s.labels[t.id] || shortName(t.title), photo: tilePhoto(t), shape: s.shapes[t.id] }));
  const own = board.mine.filter((p) => !p.section).map((p): PicturePiece => ({ id: p.id, label: s.labels[p.id] || p.caption, photo: photoSrc(p.id, "full"), shape: s.shapes[p.id] }));
  const cards = s.cards.filter((c) => !(c.section && tucked.has(c.section)) && (c.kind === "photo" ? mayPost(c.photo, userId) : c.kind === "shape" || c.text))
    .map((c): PicturePiece => (c.kind === "photo" ? { id: c.id, label: c.text, photo: c.photo!, shape: s.shapes[c.id] } : { id: c.id, label: c.text, card: c, shape: c.shape }));
  return {
    title: s.title || board.name, tagline: s.tagline, look: pictureLook(s, userId),
    pieces: weave(arrange([...folders, ...own, ...tiles], s.order), cards, s.order),
    free: placesIn(s, null),
  };
}

/** One of your boards, ready to draw. Only what's yours: what friends added to a shared board stays out. */
export async function boardPicture(userId: string, boardId: string | null): Promise<BoardPicture> {
  if (boardId) {
    const b = await reach(userId, boardId);
    if (b.role !== "owner") throw new AppError(403, "Only the person who made this board can share it.");
    if (b.style.album) throw new AppError(400, "A shared album is only for the people in it.");
  }
  const { style } = boardId ? await reach(userId, boardId) : await getBoardStyle(userId);
  const board = await previewBoard(userId, boardId, false, !!style.pics);
  if (boardId && board.tiles.length) {
    const own = new Set((await (await db()).query("select id from board_items where user_id = $1", [userId])).map((r) => r.id as string));
    board.tiles = board.tiles.filter((t) => own.has(t.id));
  }
  return pictureFrom(board, userId);
}

/** What makes it in: photos first, a few words among them, in the board's order. */
export function choose(pieces: PicturePiece[], off: Set<string>, max: number): PicturePiece[] {
  const left = pieces.filter((p) => !off.has(p.id)), photos = left.filter((p) => p.photo), words = left.filter((p) => p.card && p.card.kind !== "shape");
  const nWords = Math.min(words.length, Math.max(2, max - photos.length)), nPhotos = Math.min(photos.length, max - nWords);
  const plain = left.filter((p) => !p.photo && !p.card).slice(0, Math.max(0, max - nWords - nPhotos));
  const keep = new Set([...photos.slice(0, nPhotos), ...words.slice(0, nWords), ...plain].map((p) => p.id));
  return left.filter((p) => keep.has(p.id));
}

/** A piece's place in the picture, in pixels from the corner of the board's area. */
export interface Spot { piece: PicturePiece; x: number; y: number; w: number; h: number; r: number; shape: ShapeId; tape: boolean; back?: string }
const ROWS: Record<number, number[]> = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };
const LAYERED: ShapeId[] = ["rect", "polaroid", "arch", "polaroid", "round", "circle", "rect", "polaroid", "arch"];
const SHAPES: ShapeId[] = ["arch", "circle", "round", "pill", "arch", "round", "circle", "arch", "pill"];
const LEAN = [-3, 2.5, 2, -2.5, 3.5, -1.5, 2, -3, 1.5];

/** Lays the pieces out the way the board does: where you put them, piled up like a collage, or in tidy rows. */
export function placeAll(p: Pick<BoardPicture, "free"> & { look: Pick<PictureLook, "layout"> }, pieces: PicturePiece[], w: number, h: number): Spot[] {
  if (p.look.layout === "free") {
    const spots = byHand(p.free, pieces, w, h);
    if (spots.length >= Math.min(3, pieces.length)) return spots;
  }
  if (!pieces.length) return [];
  const l = p.look.layout, piled = l === "layered" || l === "shapes" || l === "torn" || l === "free", printed = l === "pinned" || l === "scrapbook";
  const gap = piled ? 0 : printed ? 26 : l === "vision" ? 6 : 16;
  const rows = ROWS[Math.min(9, pieces.length)], tall = rows.map((n) => (n === 3 ? 0.84 : 1)), sum = tall.reduce((a, b) => a + b, 0);
  const out: Spot[] = [];
  let y = 0, n = 0;
  rows.forEach((count, row) => {
    const rh = ((h - gap * (rows.length - 1)) * tall[row]) / sum;
    const parts = count === 1 ? [1] : count === 2 ? (row % 2 ? [0.43, 0.57] : [0.57, 0.43]) : row % 2 ? [0.31, 0.38, 0.31] : [0.35, 0.3, 0.35];
    let x = 0;
    for (const part of parts) {
      const cw = (w - gap * (count - 1)) * part, piece = pieces[n];
      const shape: ShapeId = piece.shape ?? (printed ? "polaroid" : l === "torn" ? "torn" : l === "shapes" ? SHAPES[n % 9] : l === "bubbles" ? "circle" : l === "arches" ? "arch" : piled ? LAYERED[n % 9] : l === "vision" || l === "grid" ? "rect" : "round");
      // A collage overlaps a little. Even shapes stay even, in the middle of their place.
      const over = (n: number) => (piled ? Math.min(n * 1.1, n + 60) : n), even = SQUARE_SHAPES.includes(shape) && !piece.card;
      const side = over(Math.min(cw, rh)), sw = even ? side : over(cw), sh = even ? side : over(rh);
      out.push({ piece, x: x + (cw - sw) / 2, y: y + (rh - sh) / 2, w: sw, h: sh, r: piled ? LEAN[n % 9] : printed ? LEAN[n % 9] * 0.7 : 0, shape, tape: (printed || (piled && l !== "shapes")) && n % 3 !== 2 && (shape === "rect" || shape === "polaroid" || shape === "torn") });
      x += cw + gap;
      n++;
    }
    y += rh + gap;
  });
  // In a pile the first ones lie on top, so the names along their bottom edges aren't covered.
  return piled ? out.reverse() : out;
}

/** A board arranged by hand, shrunk to fit. A long one shows from its top down, a spread-out one shows the part around its name. */
function byHand(free: Record<string, FreePos>, pieces: PicturePiece[], w: number, h: number): Spot[] {
  const mine = pieces.filter((p) => free[p.id] && p.id !== TITLE_ID && p.id !== BOARD_ID);
  const lay = layOf(Object.fromEntries([...(free[TITLE_ID] ? [TITLE_ID] : []), ...mine.map((p) => p.id)].map((id) => [id, free[id]])));
  const near = lay ? mine.filter((p) => { const q = free[p.id], m = q.x + q.w / 2; return lay.ids.has(p.id) && m >= lay.home.x && m <= lay.home.x + lay.home.w && q.y >= lay.home.y - 1; }) : [];
  const at = (lay && (lay.all.w > WIDEST || near.length < mine.length) && near.length >= Math.min(3, mine.length) ? near : mine).map((piece) => { const q = free[piece.id]; return { piece, q, h: q.h ?? q.w * 1.25 }; });
  if (!at.length) return [];
  const x0 = Math.min(...at.map((a) => a.q.x)), y0 = Math.min(...at.map((a) => a.q.y)), x1 = Math.max(...at.map((a) => a.q.x + a.q.w));
  const wide = Math.max(20, x1 - x0), most = (h / w) * wide * 1.35;
  const seen = at.filter((a) => a.q.y - y0 + a.h <= most);
  if (!seen.length) return [];
  const high = Math.max(...seen.map((a) => a.q.y - y0 + a.h)), k = Math.min(w / wide, h / high);
  const dx = (w - wide * k) / 2, dy = (h - high * k) / 2;
  return seen.sort((a, b) => a.q.z - b.q.z).map(({ piece, q, h: ph }) => ({
    piece, x: dx + (q.x - x0) * k, y: dy + (q.y - y0) * k, w: q.w * k, h: ph * k, r: q.r, shape: (piece.card ? piece.shape : q.s) ?? piece.shape ?? "rect", tape: q.t === 1, back: q.b,
  }));
}

/** Letters as big as fit in a box, in pixels. */
export function fitText(text: string, w: number, h: number, max: number, min = 18): number {
  const longest = Math.max(1, ...text.split(/\s+/).map((x) => x.length));
  const size = Math.min(max, Math.sqrt((w * h * 0.7) / (Math.max(3, text.length) * 0.6 * 1.15)), w / (longest * 0.64));
  return Math.round(Math.max(min, size));
}
