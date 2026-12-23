// How someone lays out the posts on their profile: sections, layouts, photo shapes, colours and lettering.
// Shared by the server (to clean what's saved) and the browser (to draw it). No design at all = the standard grid.
import { BOARD_FONTS, BOARD_THEMES, contrast, type BoardFontId, type BoardThemeId, type ShapeId } from "./boardTheme";

export const PROFILE_LAYOUTS = {
  grid: { label: "Grid", hint: "Three across, neat and even" },
  collage: { label: "Collage", hint: "Big and small photos, fitted together" },
  cutouts: { label: "Scrapbook", hint: "Overlapped, tilted and taped down" },
  strip: { label: "Row", hint: "One line you swipe sideways" },
  big: { label: "Large", hint: "Two across, bigger photos" },
} as const;
export type ProfileLayoutId = keyof typeof PROFILE_LAYOUTS;

/** "mix" gives every photo a different shape. */
export const PROFILE_SHAPES = {
  rect: "Square", round: "Rounded", circle: "Circle", arch: "Arch", pill: "Pill", blob: "Pebble", polaroid: "Polaroid", heart: "Heart", star: "Star", burst: "Burst", mix: "Mix",
} as const;
export type ProfileShapeId = keyof typeof PROFILE_SHAPES;
export const SHAPE_MIX: ShapeId[] = ["arch", "circle", "round", "pill", "blob", "polaroid", "burst"];

/** picked: posts they chose, under a name like "Trip 2027". posts: everything. videos: every video. */
export type ProfileSectionKind = "picked" | "posts" | "videos";
export interface ProfileSection {
  id: string;
  kind: ProfileSectionKind;
  /** Can be empty for posts and videos: then there's no heading. */
  title: string;
  layout: ProfileLayoutId;
  shape: ProfileShapeId;
  /** The chosen posts, in order (picked sections only). */
  posts?: string[];
  /** The posts section only: leave out what the other sections already show. */
  rest?: boolean;
}
export interface ProfileDesign {
  theme?: BoardThemeId;
  /** Their own background colour, instead of a theme's. */
  bg?: string;
  font?: BoardFontId;
  sections: ProfileSection[];
}

export const MAX_SECTIONS = 8;
export const MAX_SECTION_POSTS = 30;
export const MAX_SECTION_TITLE = 30;
export const SECTION_IDEAS = ["Trip 2027", "Favourites", "Weekends", "Food", "Friends", "Firsts"];

export const POSTS_SECTION: ProfileSection = { id: "posts", kind: "posts", title: "", layout: "grid", shape: "rect" };
export const plainDesign = (): ProfileDesign => ({ sections: [{ ...POSTS_SECTION }] });

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

/** Whatever was sent or stored, made safe. All posts always has a place, so a new post can never go missing. */
export function cleanDesign(input: unknown): ProfileDesign {
  const d = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const sections: ProfileSection[] = [];
  const ids = new Set<string>();
  for (const raw of Array.isArray(d.sections) ? d.sections : []) {
    if (!raw || typeof raw !== "object") continue;
    const s = raw as Record<string, unknown>;
    const kind = s.kind === "picked" || s.kind === "posts" || s.kind === "videos" ? s.kind : null;
    if (!kind) continue;
    const id = kind === "picked" ? String(s.id ?? "") : kind;
    if (ids.has(id) || (kind === "picked" && !/^s[a-z0-9]{1,12}$/.test(id))) continue;
    if (sections.length >= MAX_SECTIONS && kind !== "posts") continue;
    ids.add(id);
    const title = (typeof s.title === "string" ? s.title : "").replace(/\s+/g, " ").trim().slice(0, MAX_SECTION_TITLE).trim();
    sections.push({
      id, kind, title: title || (kind === "picked" ? "Collage" : ""),
      layout: has(PROFILE_LAYOUTS, s.layout) ? s.layout : "grid",
      shape: has(PROFILE_SHAPES, s.shape) ? s.shape : "rect",
      ...(kind === "picked" && { posts: [...new Set((Array.isArray(s.posts) ? s.posts : []).filter((x): x is string => typeof x === "string"))].slice(0, MAX_SECTION_POSTS) }),
      ...(kind === "posts" && s.rest === true && { rest: true }),
    });
  }
  if (!ids.has("posts")) sections.push({ ...POSTS_SECTION });
  const bg = typeof d.bg === "string" && /^#[0-9a-f]{6}$/i.test(d.bg) ? d.bg.toLowerCase() : undefined;
  return {
    ...(bg ? { bg } : has(BOARD_THEMES, d.theme) && d.theme !== "paper" && { theme: d.theme }),
    ...(has(BOARD_FONTS, d.font) && d.font !== "clean" && { font: d.font }),
    sections,
  };
}

/** Nothing changed from the standard profile, so there's nothing worth keeping. */
export function isPlain(d: ProfileDesign): boolean {
  const [s] = d.sections;
  return !d.theme && !d.bg && !d.font && d.sections.length === 1 && !s.title && s.layout === "grid" && s.shape === "rect";
}

export const pickedIds = (d: ProfileDesign): string[] => [...new Set(d.sections.flatMap((s) => s.posts ?? []))];

/** Keep only posts this viewer may see. */
export function onlyVisible(d: ProfileDesign, visible: Set<string>): ProfileDesign {
  return { ...d, sections: d.sections.map((s) => (s.posts ? { ...s, posts: s.posts.filter((id) => visible.has(id)) } : s)) };
}

/** The posts each section shows, in order. */
export function fillSections<P extends { id: string; mediaKind: string }>(d: ProfileDesign, posts: P[]): { section: ProfileSection; posts: P[] }[] {
  const byId = new Map(posts.map((p) => [p.id, p]));
  const videos = d.sections.some((s) => s.kind === "videos");
  const shown = new Set(pickedIds(d));
  return d.sections.map((section) => ({
    section,
    posts: section.kind === "picked" ? (section.posts ?? []).flatMap((id) => byId.get(id) ?? [])
      : section.kind === "videos" ? posts.filter((p) => p.mediaKind === "video")
      : section.rest ? posts.filter((p) => !shown.has(p.id) && !(videos && p.mediaKind === "video")) : posts,
  }));
}

// ---------- colours ----------

const mix = (a: string, b: string, t: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, "0")).join("");

export interface ProfileColours { bg: string; ink: string; sub: string; accent: string; onAccent: string; soft: string }
/** The profile's colours, or null for Lively's plain white. Words always stay readable, whatever background they choose. */
export function coloursOf(d: Pick<ProfileDesign, "theme" | "bg">): ProfileColours | null {
  const readable = (bg: string) => ["#111111", "#ffffff"].sort((a, b) => contrast(bg, b) - contrast(bg, a)).find((c) => contrast(bg, c) >= 4.5) ?? "#000000"; // black always passes where those two don't
  // Buttons are a touch of the word colour. On mid-tones that drowns the words, so they go the other way.
  const softFor = (bg: string, ink: string, sub: string) => {
    const s = mix(ink, bg, 0.1);
    return Math.min(contrast(ink, s), contrast(sub, s)) >= 4.5 ? s : mix(contrast("#ffffff", ink) > contrast("#000000", ink) ? "#ffffff" : "#000000", bg, 0.25);
  };
  if (d.bg) {
    const ink = readable(d.bg);
    const soft = mix(ink, d.bg, 0.75);
    const sub = contrast(soft, d.bg) >= 4.5 ? soft : ink;
    return { bg: d.bg, ink, sub, accent: ink, onAccent: d.bg, soft: softFor(d.bg, ink, sub) };
  }
  if (!d.theme) return null;
  const t = BOARD_THEMES[d.theme];
  const sub = contrast(t.sub, t.bg) >= 4.5 ? t.sub : t.ink;
  return { bg: t.bg, ink: t.ink, sub, accent: t.accent, onAccent: readable(t.accent), soft: softFor(t.bg, t.ink, sub) };
}
export const fontOf = (d: Pick<ProfileDesign, "font">): string | undefined => (d.font && d.font !== "clean" ? BOARD_FONTS[d.font].family : undefined);

// ---------- layouts ----------

/** Column and row spans on a 3-column grid of squares. Every row comes out full, whatever the number of photos. */
export function collageSpans(n: number): [number, number][] {
  const FULL: [number, number][][] = [
    [[2, 2], [1, 1], [1, 1]],
    [[1, 2], [2, 1], [1, 1], [1, 1]],
    [[1, 1], [2, 2], [1, 1]],
    [[1, 1], [1, 1], [1, 1]],
  ];
  const out: [number, number][] = [];
  for (let k = 0; n - out.length > 0; k++) {
    const left = n - out.length;
    if (left === 1) out.push([3, 2]);
    else if (left === 2) out.push([2, 1], [1, 1]);
    else out.push(...(FULL[k % 4].length <= left ? FULL[k % 4] : FULL[0]));
  }
  return out;
}

/** A place on a scrapbook page: x, y, w and h out of a page 100 wide; r is the tilt in degrees. */
export interface Place { x: number; y: number; w: number; h: number; r: number; z: number; shape: ShapeId; tape?: boolean }
export const SCRAPBOOK_PAGES: Record<1 | 2 | 3 | 4 | 5 | 6, { h: number; places: Place[] }[]> = {
  1: [{ h: 76, places: [{ x: 18, y: 5, w: 64, h: 66, r: -2, z: 1, shape: "rect", tape: true }] }],
  2: [{ h: 72, places: [{ x: 4, y: 5, w: 52, h: 58, r: -3, z: 1, shape: "rect", tape: true }, { x: 48, y: 16, w: 48, h: 52, r: 3, z: 2, shape: "polaroid" }] }],
  3: [{ h: 100, places: [
    { x: 3, y: 4, w: 56, h: 56, r: -2.5, z: 1, shape: "rect", tape: true }, { x: 52, y: 12, w: 45, h: 50, r: 3, z: 2, shape: "polaroid" }, { x: 20, y: 54, w: 60, h: 42, r: 1, z: 3, shape: "round", tape: true },
  ] }],
  4: [{ h: 112, places: [
    { x: 3, y: 4, w: 52, h: 60, r: -2.5, z: 1, shape: "rect", tape: true }, { x: 50, y: 6, w: 46, h: 46, r: 3, z: 2, shape: "circle" },
    { x: 5, y: 60, w: 44, h: 47, r: 2.5, z: 3, shape: "polaroid" }, { x: 45, y: 49, w: 52, h: 58, r: -2, z: 2, shape: "arch" },
  ] }],
  5: [{ h: 122, places: [
    { x: 3, y: 4, w: 55, h: 58, r: -2, z: 1, shape: "rect", tape: true }, { x: 53, y: 6, w: 44, h: 48, r: 3, z: 2, shape: "polaroid" }, { x: 59, y: 50, w: 38, h: 38, r: 0, z: 3, shape: "circle" },
    { x: 4, y: 58, w: 58, h: 42, r: 1.5, z: 2, shape: "round", tape: true }, { x: 36, y: 86, w: 56, h: 33, r: -2, z: 4, shape: "rect" },
  ] }],
  6: [
    { h: 127, places: [
      { x: 3, y: 4, w: 56, h: 62, r: -2.5, z: 2, shape: "rect", tape: true }, { x: 53, y: 7, w: 44, h: 49, r: 3.5, z: 3, shape: "polaroid" }, { x: 57, y: 53, w: 39, h: 39, r: 0, z: 4, shape: "circle" },
      { x: 4, y: 63, w: 53, h: 38, r: 2, z: 3, shape: "round" }, { x: 44, y: 88, w: 52, h: 34, r: -3, z: 2, shape: "rect", tape: true }, { x: 7, y: 94, w: 34, h: 30, r: 5, z: 5, shape: "blob" },
    ] },
    { h: 126, places: [
      { x: 3, y: 4, w: 43, h: 57, r: -3, z: 2, shape: "arch" }, { x: 41, y: 4, w: 56, h: 48, r: 2, z: 3, shape: "round", tape: true }, { x: 5, y: 57, w: 42, h: 46, r: 3, z: 4, shape: "polaroid" },
      { x: 45, y: 48, w: 52, h: 42, r: -2, z: 3, shape: "rect", tape: true }, { x: 64, y: 86, w: 33, h: 36, r: 4, z: 5, shape: "circle" }, { x: 26, y: 93, w: 42, h: 29, r: -3, z: 4, shape: "pill" },
    ] },
  ],
};
/** Photos dealt out over scrapbook pages, six at a time and never one left alone if it can share. */
export function scrapbookPages(n: number): { h: number; places: Place[] }[] {
  const out: { h: number; places: Place[] }[] = [];
  let left = n;
  while (left > 0) {
    const take = (left === 7 ? 4 : Math.min(6, left)) as 1 | 2 | 3 | 4 | 5 | 6;
    const pages = SCRAPBOOK_PAGES[take];
    out.push(pages[out.length % pages.length]);
    left -= take;
  }
  return out;
}

// ---------- one-tap looks ----------

export const PROFILE_LOOKS = {
  standard: { label: "Standard", hint: "The classic grid" },
  collage: { label: "Collage first", hint: "A collage on top, then your videos and posts" },
  scrapbook: { label: "Scrapbook", hint: "Taped photos on warm paper" },
  shapes: { label: "Bold shapes", hint: "Arches, circles and colour" },
  night: { label: "After dark", hint: "Large photos on black" },
} as const;
export type ProfileLookId = keyof typeof PROFILE_LOOKS;

/** A whole profile in one tap, made from posts they already have. Named sections they made are kept. */
export function applyLook(look: ProfileLookId, now: ProfileDesign, posts: { id: string; mediaKind: string }[]): ProfileDesign {
  if (look === "standard") return plainDesign();
  const L = {
    collage: { layout: "collage", shape: "rect", posts: "grid", postShape: "rect" },
    scrapbook: { theme: "linen", font: "serif", layout: "cutouts", shape: "mix", posts: "grid", postShape: "round" },
    shapes: { theme: "lively", font: "rounded", layout: "collage", shape: "mix", posts: "grid", postShape: "arch" },
    night: { theme: "afterdark", layout: "big", shape: "round", posts: "grid", postShape: "round" },
  } as const;
  const l = L[look];
  const own = now.sections.filter((s) => s.kind === "picked").map((s) => ({ ...s, layout: l.layout, shape: l.shape }) as ProfileSection);
  const first: ProfileSection[] = own.length || !posts.length ? own : [{ id: "s1", kind: "picked", title: "Favourites", layout: l.layout, shape: l.shape, posts: posts.slice(0, look === "night" ? 4 : 6).map((p) => p.id) }];
  return cleanDesign({
    ...l, sections: [
      ...first,
      ...(posts.some((p) => p.mediaKind === "video") ? [{ id: "videos", kind: "videos", title: "Videos", layout: "strip", shape: "round" }] : []),
      { id: "posts", kind: "posts", title: "Posts", layout: l.posts, shape: l.postShape, rest: true },
    ],
  });
}
