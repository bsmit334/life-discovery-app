// Shared (browser + server) rules for the parts of a profile people design themselves:
// the banner behind their photo, pronouns, what a creator or business is about, and their grid.
import { unsplash } from "./photos";
import type { ProfileDesign } from "./profileDesign";
import type { Banner } from "./types";

export const BANNER_RATIO = 7 / 2; // width : height, the same on phones and computers, so the crop is what people see
export const BANNER_WIDTH = 1610;
export const MAX_PINS = 3;
export const MAX_ORDER = 300;
export const MAX_HIGHLIGHTS = 20;
export const MAX_FORMER_NAMES = 10;
export const MAX_HIGHLIGHT_ITEMS = 50;
export const MAX_HIGHLIGHT_TITLE = 20;

/** What's stored in users.profile_style. Never send this to the browser as is: publicStyle picks what others see. */
export interface ProfileStyle {
  banner?: { path?: string; url?: string; preset?: string };
  pronouns?: string;
  category?: string;
  pins?: string[];
  order?: string[];
  /** Sections, colours and shapes for their posts (lib/profileDesign.ts). None: the standard grid. */
  design?: ProfileDesign;
  /** Usernames they had before, oldest first, so old links still find them (movedTo in lib/social.ts). */
  formerNames?: { name: string; at: string }[];
  /** Turned off "Show me in search and suggestions" (lib/people.ts). */ unlisted?: boolean;
}

/** Ready-made banners: photos (Unsplash) and plain colours in the Lively palette. */
export const BANNER_PRESETS: { id: string; label: string; photo?: string; css?: string }[] = [
  { id: "coffee", label: "Cafe", photo: "1517248135467-4c7edcad34c4" },
  { id: "show", label: "Live show", photo: "1501281668745-f7f57925c3b4" },
  { id: "bar", label: "Night out", photo: "1514933651103-005eec06c04b" },
  { id: "trail", label: "Travel", photo: "1501761095094-94d36f57edbb" },
  { id: "forest", label: "Forest", css: "linear-gradient(120deg, #0f3a2d, #2f7a5f)" },
  { id: "lime", label: "Lime", css: "linear-gradient(120deg, #c5dc58, #e6efb0)" },
  { id: "cream", label: "Cream", css: "linear-gradient(120deg, #f3e6c4, #fbf5e5)" },
  { id: "clay", label: "Clay", css: "linear-gradient(120deg, #a4452c, #e39a6b)" },
  { id: "lake", label: "Lake", css: "linear-gradient(120deg, #1d4e6b, #7fb4c9)" },
  { id: "ink", label: "Ink", css: "linear-gradient(120deg, #111111, #3d3d3d)" },
];

/** Creators and businesses pick what they're about, so people know what they'll get. */
export const CATEGORIES = [
  "Food and drink", "Cafe or restaurant", "Fitness", "Sports", "Outdoors", "Travel", "Arts and crafts", "Music", "Photography", "Dance",
  "Fashion and style", "Beauty", "Games and collecting", "Books and learning", "Careers", "Shop", "Club or community", "Event organizer", "Venue", "Local services",
];

export const isPreset = (v: unknown): v is string => typeof v === "string" && BANNER_PRESETS.some((p) => p.id === v);

export function cleanPronouns(v: string): string | undefined {
  return v.replace(/[^\p{L}\p{M}/ ,'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 30) || undefined;
}
export const cleanCategory = (v: string): string | undefined => (CATEGORIES.includes(v) ? v : undefined);

/** The stored settings, or none if this account never changed anything (or the database update hasn't run). */
export const styleOf = (v: unknown): ProfileStyle => (v && typeof v === "object" && !Array.isArray(v) ? (v as ProfileStyle) : {});

export function publicStyle(v: unknown): { banner?: Banner; pronouns?: string; category?: string } {
  const s = styleOf(v);
  const banner: Banner | undefined = isPreset(s.banner?.preset) ? { preset: s.banner!.preset! } : s.banner?.url ? { url: s.banner.url } : undefined;
  return { ...(banner && { banner }), ...(s.pronouns && { pronouns: s.pronouns }), ...(s.category && { category: s.category }) };
}

/** How to paint a banner: a photo address, or a CSS background. */
export function bannerLook(b: Banner, w = BANNER_WIDTH): { src?: string; css?: string } {
  if ("url" in b) return { src: b.url };
  const p = BANNER_PRESETS.find((x) => x.id === b.preset);
  return p?.photo ? { src: unsplash(p.photo, w, 1 / BANNER_RATIO) } : { css: p?.css };
}
