// Shared (browser + server) rules for what can sit on a story: text, mentions, places, links, polls,
// questions and shared posts. Positions are percentages of the 9:16 frame, so a story looks the same on
// every screen. Text is kept as text (not painted into the photo) so the word check can read it.
import { filterCss } from "./postMedia";

export type Audience = "followers" | "friends" | "close";
export const AUDIENCE_LABEL: Record<Audience, string> = { followers: "Followers", friends: "Friends", close: "Close friends" };
export const cleanAudience = (v: unknown): Audience => (v === "friends" || v === "close" ? v : "followers");

export const MAX_STICKERS = 20;
export const MAX_BATCH = 10;
export const MAX_STORY_SECONDS = 60;
export const PHOTO_MS = 5000;

export const FONTS = ["modern", "serif", "marker", "type", "poster"] as const;
export type Font = (typeof FONTS)[number];
export const FONT_LABEL: Record<Font, string> = { modern: "Modern", serif: "Classic", marker: "Handwritten", type: "Typewriter", poster: "Poster" };
export const COLORS = ["#ffffff", "#111111", "#164A3A", "#C5DC58", "#E4572E", "#F2B134", "#2E86AB", "#8E5BA6", "#F4A6B8"] as const;

interface Base { id: string; x: number; y: number; scale: number; rot: number }
export type TextSticker = Base & { kind: "text"; text: string; font: Font; color: string; box: boolean };
export type MentionSticker = Base & { kind: "mention"; username: string };
export type PlaceSticker = Base & { kind: "place"; activityId: string; title: string };
export type LinkSticker = Base & { kind: "link"; url: string; label: string };
export type PollSticker = Base & { kind: "poll"; question: string; options: string[] };
export type QuestionSticker = Base & { kind: "question"; prompt: string };
export type PostSticker = Base & { kind: "post"; postId: string; username: string };
export type Sticker = TextSticker | MentionSticker | PlaceSticker | LinkSticker | PollSticker | QuestionSticker | PostSticker;

/** How a video plays. Photos have all of this painted in before upload. */
export interface Look { fit?: "cover" | "contain"; filter?: string; start?: number; end?: number }

const num = (v: unknown, lo: number, hi: number, or: number) => {
  const n = typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100 : or;
};
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "");
const line = (v: unknown, max: number) => text(v, max * 2).replace(/\s+/g, " ").slice(0, max);

/** A web address people can tap. Only http(s), and never one that hides its real site behind a login name. */
export function cleanLink(v: unknown): string | null {
  const raw = text(v, 500);
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Keep only stickers we understand, in range. The server also checks people, places and posts are real. */
export function cleanStickers(input: unknown): Sticker[] {
  if (!Array.isArray(input)) return [];
  const out: Sticker[] = [];
  const ids = new Set<string>();
  for (const raw of input.slice(0, MAX_STICKERS)) {
    if (!raw || typeof raw !== "object") continue;
    const s = raw as Record<string, unknown>;
    const id = typeof s.id === "string" && /^[a-z0-9]{1,16}$/i.test(s.id) && !ids.has(s.id) ? s.id : `s${out.length}x${ids.size}`;
    const base: Base = { id, x: num(s.x, 0, 100, 50), y: num(s.y, 0, 100, 50), scale: num(s.scale, 0.3, 5, 1), rot: num(s.rot, -360, 360, 0) };
    let made: Sticker | null = null;
    if (s.kind === "text") {
      const t = text(s.text, 300);
      if (t) made = { ...base, kind: "text", text: t, font: FONTS.includes(s.font as Font) ? (s.font as Font) : "modern", color: COLORS.includes(s.color as never) ? (s.color as string) : COLORS[0], box: s.box === true };
    } else if (s.kind === "mention") {
      const u = text(s.username, 40).replace(/^@/, "").toLowerCase();
      if (u) made = { ...base, kind: "mention", username: u };
    } else if (s.kind === "place") {
      const a = text(s.activityId, 120);
      if (a) made = { ...base, kind: "place", activityId: a, title: line(s.title, 80) };
    } else if (s.kind === "link") {
      const url = cleanLink(s.url);
      if (url) made = { ...base, kind: "link", url, label: line(s.label, 40) || new URL(url).hostname.replace(/^www\./, "") };
    } else if (s.kind === "poll") {
      const options = (Array.isArray(s.options) ? s.options : []).map((o) => line(o, 30)).filter(Boolean).slice(0, 4);
      if (options.length >= 2) made = { ...base, kind: "poll", question: line(s.question, 80), options };
    } else if (s.kind === "question") {
      made = { ...base, kind: "question", prompt: line(s.prompt, 80) || "Ask me anything" };
    } else if (s.kind === "post") {
      const p = text(s.postId, 60);
      if (p) made = { ...base, kind: "post", postId: p, username: text(s.username, 40) };
    }
    if (made) { ids.add(made.id); out.push(made); }
  }
  return out;
}

export function cleanLook(input: unknown): Look {
  const s = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: Look = {};
  if (s.fit === "cover" || s.fit === "contain") out.fit = s.fit;
  if (typeof s.filter === "string" && filterCss(s.filter)) out.filter = s.filter;
  const start = num(s.start, 0, 3600, 0), end = num(s.end, 0, 3600, 0);
  if (start > 0) out.start = start;
  if (end > start) out.end = Math.min(end, start + MAX_STORY_SECONDS);
  return out;
}

/** Every word on a story, for the word check and for people who use a screen reader. */
export function wordsOn(stickers: Sticker[]): string[] {
  return stickers.flatMap((s) => (s.kind === "text" ? [s.text] : s.kind === "poll" ? [s.question, ...s.options] : s.kind === "question" ? [s.prompt] : s.kind === "link" ? [s.label] : [])).filter(Boolean);
}
