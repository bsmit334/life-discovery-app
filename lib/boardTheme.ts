// How a Life Board looks. Shared by the server (to clean what's saved) and the browser (to draw it).
// Everything here is private to the board's owner.

export const BOARD_THEMES = {
  lively: { label: "Lively", bg: "#fbf5e5", ink: "#164a3a", sub: "#5b6b60", accent: "#c5dc58", card: "#ffffff", dark: false },
  paper: { label: "Paper", bg: "#ffffff", ink: "#111111", sub: "#767676", accent: "#164a3a", card: "#ffffff", dark: false },
  sage: { label: "Sage", bg: "#e7eedf", ink: "#1f3b2f", sub: "#5d6f62", accent: "#164a3a", card: "#ffffff", dark: false },
  cork: { label: "Cork", bg: "#c89f74", ink: "#2b1d10", sub: "#4f3a26", accent: "#164a3a", card: "#fffdf7", dark: false },
  forest: { label: "Forest", bg: "#164a3a", ink: "#ffffff", sub: "#b9cbbf", accent: "#c5dc58", card: "#1e5a48", dark: true },
  night: { label: "Night", bg: "#121212", ink: "#ffffff", sub: "#a3a3a3", accent: "#c5dc58", card: "#1e1e1e", dark: true },
} as const;
export type BoardThemeId = keyof typeof BOARD_THEMES;

export const BOARD_LAYOUTS = {
  collage: { label: "Mood board", hint: "Big and small photos, edge to edge" },
  pinned: { label: "Pinned", hint: "Printed photos pinned to a wall" },
  grid: { label: "Grid", hint: "Even squares, tidy and calm" },
} as const;
export type BoardLayoutId = keyof typeof BOARD_LAYOUTS;

/** s = small square, t = tall, w = wide, l = large. */
export const TILE_SIZES = ["s", "t", "w", "l"] as const;
export type TileSize = (typeof TILE_SIZES)[number];
export const TILE_SIZE_LABELS: Record<TileSize, string> = { s: "Small", t: "Tall", w: "Wide", l: "Large" };

export interface BoardStyle {
  title: string;
  tagline: string;
  theme: BoardThemeId;
  layout: BoardLayoutId;
  coverId: string | null;
  order: string[];
  sizes: Record<string, TileSize>;
  photos: Record<string, string>;
}

export const DEFAULT_STYLE: BoardStyle = { title: "", tagline: "", theme: "lively", layout: "collage", coverId: null, order: [], sizes: {}, photos: {} };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A cover photo can be a web photo (https) or your own upload served by this app. */
export function cleanPhotoUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 600) return null;
  const s = v.trim();
  if (/^\/api\/media\/u\/[A-Za-z0-9_]+\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Turns anything a browser sends into a safe, bounded style. Unknown keys and bad values are dropped. */
export function cleanStyle(input: unknown, base: BoardStyle = DEFAULT_STYLE): BoardStyle {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const has = (k: string) => Object.prototype.hasOwnProperty.call(i, k);
  const out: BoardStyle = { ...base, order: [...base.order], sizes: { ...base.sizes }, photos: { ...base.photos } };
  if (has("title")) out.title = str(i.title, 60);
  if (has("tagline")) out.tagline = str(i.tagline, 140);
  if (has("theme") && typeof i.theme === "string" && i.theme in BOARD_THEMES) out.theme = i.theme as BoardThemeId;
  if (has("layout") && typeof i.layout === "string" && i.layout in BOARD_LAYOUTS) out.layout = i.layout as BoardLayoutId;
  if (has("coverId")) out.coverId = typeof i.coverId === "string" && ID.test(i.coverId) ? i.coverId : null;
  if (has("order") && Array.isArray(i.order)) out.order = [...new Set(i.order.filter((x): x is string => typeof x === "string" && ID.test(x)))].slice(0, 2000);
  if (has("sizes") && i.sizes && typeof i.sizes === "object") {
    out.sizes = {};
    for (const [k, v] of Object.entries(i.sizes as Record<string, unknown>).slice(0, 2000)) if (ID.test(k) && TILE_SIZES.includes(v as TileSize)) out.sizes[k] = v as TileSize;
  }
  if (has("photos") && i.photos && typeof i.photos === "object") {
    out.photos = {};
    for (const [k, v] of Object.entries(i.photos as Record<string, unknown>).slice(0, 2000)) {
      const url = cleanPhotoUrl(v);
      if (ID.test(k) && url) out.photos[k] = url;
    }
  }
  return out;
}

/** Board items in the owner's chosen order; anything new goes first, newest first. */
export function arrange<T extends { id: string }>(items: T[], order: string[]): T[] {
  const pos = new Map(order.map((id, n) => [id, n]));
  const known = items.filter((i) => pos.has(i.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  return [...items.filter((i) => !pos.has(i.id)), ...known];
}

/** Default rhythm so an untouched board already reads like a mood board. */
const RHYTHM: TileSize[] = ["l", "s", "t", "s", "s", "w", "s", "t", "s", "s", "l", "s", "s", "w"];
export function autoSize(n: number): TileSize {
  return RHYTHM[n % RHYTHM.length];
}
