// Shared (browser + server) rules for how a post's photos and videos are framed:
// carousel slides, crop shape, filters and video trim. Photos have their crop and filter
// baked in by the browser before upload; videos keep the original file and these
// settings are applied when the video plays.

export type Aspect = "1:1" | "4:5" | "16:9" | "9:16";
export type PostFormat = "post" | "reel";

export const POST_ASPECTS: Aspect[] = ["4:5", "1:1", "16:9"];
export const REEL_ASPECT: Aspect = "9:16";
export const MAX_SLIDES = 10;
export const MAX_VIDEO_SECONDS = 600;

/** Adding photos to a post: keep what fits under the limit, and say so when some are left out. */
export function takePhotos<T>(have: number, picked: T[]): { keep: T[]; note: string } {
  const keep = picked.slice(0, Math.max(0, MAX_SLIDES - have));
  const left = picked.length - keep.length;
  return { keep, note: left ? `A post holds up to ${MAX_SLIDES} photos, so ${left} ${left === 1 ? "was" : "were"} left out.` : "" };
}

/** iPhone photos (HEIC) sometimes arrive with no type at all, so the name counts too. */
export const isHeic = (f: { type: string; name: string }) => /^image\/hei[cf]$/.test(f.type) || (!f.type && /\.hei[cf]$/i.test(f.name));

export const ASPECT_RATIO: Record<Aspect, number> = { "1:1": 1, "4:5": 4 / 5, "16:9": 16 / 9, "9:16": 9 / 16 };
export const ASPECT_LABEL: Record<Aspect, string> = { "1:1": "Square", "4:5": "Portrait", "16:9": "Landscape", "9:16": "Full screen" };

/** Our own filter set (names are ours, not Instagram's). Values are CSS filter strings. */
export const FILTERS: { id: string; label: string; css: string }[] = [
  { id: "none", label: "Original", css: "none" },
  { id: "bright", label: "Bright", css: "brightness(1.1) contrast(1.05) saturate(1.1)" },
  { id: "warm", label: "Warm", css: "sepia(0.25) saturate(1.25) contrast(1.05)" },
  { id: "cool", label: "Cool", css: "hue-rotate(-12deg) saturate(1.1) brightness(1.04)" },
  { id: "vivid", label: "Vivid", css: "saturate(1.5) contrast(1.1)" },
  { id: "fade", label: "Fade", css: "contrast(0.85) brightness(1.1) saturate(0.8)" },
  { id: "golden", label: "Golden", css: "sepia(0.4) saturate(1.4) hue-rotate(-8deg) brightness(1.05)" },
  { id: "forest", label: "Forest", css: "hue-rotate(10deg) saturate(1.15) contrast(1.05)" },
  { id: "mono", label: "Mono", css: "grayscale(1) contrast(1.05)" },
  { id: "noir", label: "Noir", css: "grayscale(1) contrast(1.4) brightness(0.9)" },
];
const FILTER_CSS: Record<string, string> = Object.fromEntries(FILTERS.map((f) => [f.id, f.css]));
export const filterCss = (id?: string) => (id && FILTER_CSS[id] && id !== "none" ? FILTER_CSS[id] : undefined);

/** One photo or video in a post. x/y (0-100) frame a video inside the crop; start/end trim it. */
export interface Slide {
  kind: "image" | "video";
  url: string;
  path?: string;
  filter?: string;
  x?: number;
  y?: number;
  start?: number;
  end?: number;
  /** A still from the video, shown as its tile and while it loads. */
  poster?: string;
  posterPath?: string;
}

const num = (v: unknown, lo: number, hi: number): number | undefined => {
  const n = Number(v);
  return v === undefined || v === null || v === "" || !Number.isFinite(n) ? undefined : Math.min(hi, Math.max(lo, Math.round(n * 10) / 10));
};

export const cleanAspect = (v: unknown, format: PostFormat): Aspect =>
  format === "reel" ? REEL_ASPECT : POST_ASPECTS.includes(v as Aspect) ? (v as Aspect) : "4:5";

export const cleanFormat = (v: unknown): PostFormat => (v === "reel" ? "reel" : "post");

/** Keep only the framing settings we understand, in range. */
export function cleanFraming(s: Record<string, unknown> | undefined | null, kind: "image" | "video"): Pick<Slide, "filter" | "x" | "y" | "start" | "end"> {
  const out: Pick<Slide, "filter" | "x" | "y" | "start" | "end"> = {};
  if (!s) return out;
  if (typeof s.filter === "string" && FILTER_CSS[s.filter] && s.filter !== "none") out.filter = s.filter;
  const x = num(s.x, 0, 100), y = num(s.y, 0, 100);
  if (x !== undefined && x !== 50) out.x = x;
  if (y !== undefined && y !== 50) out.y = y;
  if (kind === "video") {
    const start = num(s.start, 0, MAX_VIDEO_SECONDS), end = num(s.end, 0, MAX_VIDEO_SECONDS);
    if (start !== undefined && start > 0) out.start = start;
    if (end !== undefined && end > (start ?? 0) + 0.5) out.end = end;
  }
  return out;
}

/** Every slide of a post, falling back to its single photo or video for older posts. */
export function slidesOf(p: { mediaKind: "image" | "video"; mediaUrl: string; slides?: Slide[] }): Slide[] {
  return p.slides && p.slides.length ? p.slides : [{ kind: p.mediaKind, url: p.mediaUrl }];
}

/** A picture of a post, for places that can only show a picture: the photo, or a video's still if it has one. */
export const pictureOf = (p: Parameters<typeof slidesOf>[0]): string | undefined => (p.mediaKind === "image" ? p.mediaUrl : slidesOf(p)[0].poster || undefined);

/** SQL for the same thing, for posts table `t`. */
export const pictureSql = (t: string) => `case when ${t}.media_kind = 'image' then ${t}.media_url else nullif(${t}.slides->0->>'poster', '') end`;

/** Shot to fill a phone screen? Everything else is shown whole in Reels instead of being cropped to fit. */
export const fillsScreen = (aspect?: string) => !aspect || aspect === REEL_ASPECT;

export const objectPosition = (s: Slide) => (s.x !== undefined || s.y !== undefined ? `${s.x ?? 50}% ${s.y ?? 50}%` : undefined);
