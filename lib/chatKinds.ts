// What a chat message can carry besides words, shared by the server and the browser. No database here.
import type { Profile } from "./types";

type Person = Pick<Profile, "id" | "username" | "name" | "avatarUrl">;

/** Quick reactions. People can also react with any emoji from their own keyboard. */
export const REACTIONS = [
  { id: "love", label: "Love" },
  { id: "haha", label: "Haha" },
  { id: "in", label: "I'm in" },
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
  { id: "wow", label: "Wow" },
] as const;
const REACTION_LABELS = new Map<string, string>(REACTIONS.map((r) => [r.id, r.label]));
export const reactionLabel = (kind: string) => REACTION_LABELS.get(kind) ?? kind;
/** One emoji and nothing else, however many pieces it's made of (skin tones, flags, families). */
const ONE_EMOJI = /^(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)$/u;
export const isReaction = (v: unknown): v is string => typeof v === "string" && v.length <= 32 && (REACTION_LABELS.has(v) || ONE_EMOJI.test(v));

/** Our own lettered stickers. `look` picks the lettering in globals.css. */
export const STICKERS = [
  { id: "im-in", text: "I'm in", look: "pop" },
  { id: "lets-go", text: "Let's go", look: "slant" },
  { id: "on-my-way", text: "On my way", look: "road" },
  { id: "running-late", text: "Running late", look: "tape" },
  { id: "im-here", text: "I'm here", look: "pin" },
  { id: "so-jealous", text: "So jealous", look: "serif" },
  { id: "good-night", text: "What a night", look: "night" },
  { id: "thank-you", text: "Thank you", look: "script" },
  { id: "happy-birthday", text: "Happy birthday", look: "party" },
  { id: "cant-wait", text: "Can't wait", look: "outline" },
  { id: "need-coffee", text: "Need coffee", look: "cup" },
  { id: "treat-me", text: "My treat", look: "ticket" },
] as const;
export type StickerId = (typeof STICKERS)[number]["id"];

export type FileKind = "photo" | "video" | "voice";
const MB = 1024 * 1024;
/** What can be sent, and how big. The storage bucket holds the same list (supabase/044). */
export const FILE_TYPES: Record<string, { kind: FileKind; ext: string; max: number }> = {
  "image/jpeg": { kind: "photo", ext: "jpg", max: 3 * MB },
  "image/gif": { kind: "photo", ext: "gif", max: 8 * MB },
  "video/mp4": { kind: "video", ext: "mp4", max: 25 * MB },
  "video/quicktime": { kind: "video", ext: "mov", max: 25 * MB },
  "video/webm": { kind: "video", ext: "webm", max: 25 * MB },
  "audio/mp4": { kind: "voice", ext: "m4a", max: 3 * MB },
  "audio/webm": { kind: "voice", ext: "weba", max: 3 * MB },
  "audio/ogg": { kind: "voice", ext: "ogg", max: 3 * MB },
};
export const MAX_FILES = 10; // in one message
export const VOICE_SECONDS = 120;
export const VIDEO_DAYS = 30; // videos are big, so they leave the chat after this long
export const EDIT_MINUTES = 15;
export const MAX_PINS = 3;
export const POLL_OPTIONS = 12;

export interface ChatFile { id: string; kind: FileKind; type: string; w: number; h: number; seconds: number; peaks?: number[]; /** It has a small copy for the chat itself. */ small: boolean; gone: boolean }
export interface Reaction { kind: string; people: string[]; mine: boolean }
/** The message this one answers. Hidden when you can't see it yourself (sent before you joined, or by someone blocked). */
export interface Quote { id: string; name?: string; mine?: boolean; preview?: string; hidden?: boolean }

export type PollKind = "text" | "day" | "place";
export interface PollChoice { id: string; text: string; date?: string; /** A listed place or event. */ ref?: { kind: "activity" | "cityEvent"; id: string; url: string; image?: string } }
export interface PollInfo { question: string; kind: PollKind; multi: boolean; closed?: boolean; planId?: string; options: PollChoice[] }
export interface Poll extends Omit<PollInfo, "options"> { options: (PollChoice & { votes: number; mine: boolean; voters: Person[] })[]; people: number }

/** Kept with the message itself, so a list of chats can describe it without looking anywhere else. */
export interface Extra { poll?: PollInfo; sticker?: StickerId; files?: Partial<Record<FileKind, number>> }

/** What a message has on top of its words and shared card. */
export interface Extras { files?: ChatFile[]; sticker?: StickerId; poll?: Poll; replyTo?: Quote; reactions?: Reaction[]; edited?: boolean; pinned?: boolean; /** Last time anything about it changed, so open chats pick it up. */ changedAt?: string }

/** Where a plan stands now, for the card in the chat. */
export interface PlanState { id: string; title: string; when: string; myStatus?: "in" | "maybe" | "out" | "invited"; isOwner: boolean; in: number; maybe: number }

/** What someone sends. Everything is checked again on the server. */
export interface Outgoing { text?: unknown; share?: unknown; replyTo?: unknown; files?: unknown; poll?: unknown; sticker?: unknown }

const some = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
/** "Sent 3 photos". Undefined when there's nothing extra. */
export function describeExtra(e: Extra | null | undefined): string | undefined {
  if (!e) return undefined;
  if (e.poll) return `Poll: ${e.poll.question}`;
  if (e.sticker) return `Sent a sticker: ${STICKERS.find((s) => s.id === e.sticker)?.text ?? ""}`;
  const f = e.files;
  if (!f) return undefined;
  if (f.voice) return "Sent a voice message";
  const parts = [f.photo && some(f.photo, "a photo", "photos"), f.video && some(f.video, "a video", "videos")].filter(Boolean);
  return parts.length ? `Sent ${parts.join(" and ")}` : undefined;
}

export const dayName = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
/** The choice in front, or undefined when nobody has voted. The earlier one wins a tie. */
export const leading = (p: Poll) => p.options.reduce<Poll["options"][number] | undefined>((best, o) => (o.votes > (best?.votes ?? 0) ? o : best), undefined);
