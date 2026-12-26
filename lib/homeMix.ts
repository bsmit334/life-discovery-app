// The order of videos and photos on Home. Pure, so it can be tested without a database.
import type { SectionPick } from "./homeSections";
import type { CardRec } from "./recommend";
import type { ReelItem } from "./reels";

export type HomePost = Extract<ReelItem, { kind: "post" }>;
export interface HomeMedia { key: string; item: HomePost }

/** An event in one of Home's sideways rows. */
export interface HomeEvent { id: string; title: string; startsOn: string; endsOn?: string; venue: string; priceText?: string; photo: string }
/** What loads as you keep scrolling (lib/homeMore.ts). `done`: that was the last of it. */
export interface HomeMore { cards: CardRec[]; media: HomeMedia | null; events: HomeEvent[]; section: SectionPick | null; done: boolean }

/** Posts on the page to begin with. The rest come as you scroll. */
export const MAX_POSTS = 12;
/** A post older than this isn't news, so a newer one opens the page if there is one. */
const FRESH_DAYS = 14;

/** Two videos for every photo, keeping the order they came in, and what they've watched after what they haven't. */
export function videosLead<P extends { id: string; mediaKind: string }>(posts: P[], watched = new Set<string>()): P[] {
  const out: P[] = [];
  for (const group of [posts.filter((p) => !watched.has(p.id)), posts.filter((p) => watched.has(p.id))]) {
    const videos = group.filter((p) => p.mediaKind === "video"), photos = group.filter((p) => p.mediaKind !== "video");
    while (videos.length || photos.length) out.push(...videos.splice(0, 2), ...photos.splice(0, 1));
  }
  return out;
}

/**
 * Only what people posted on Lively. The page opens with somebody else's video, a new one if there is one, then a photo.
 * Your own opens it only when nobody else has posted. `from` is what the page opened with before they refreshed:
 * something else opens it now, if there is anything. The rest keep the order they came in.
 */
export function mixMedia(posts: HomePost[], o: { viewerId: string; now?: number; from?: string }): HomeMedia[] {
  const now = o.now ?? Date.now();
  const members = posts.slice(0, MAX_POSTS);
  const others = members.filter((p) => p.post.author.id !== o.viewerId), changed = others.filter((p) => p.key !== o.from);
  const pool = changed.length ? changed : others;
  const video = (p: HomePost) => p.post.mediaKind === "video";
  const fresh = (p: HomePost) => now - Date.parse(p.post.createdAt) < FRESH_DAYS * 86400000;
  const lead = pool.find((p) => video(p) && !p.watched && fresh(p)) ?? pool.find((p) => video(p) && !p.watched)
    ?? pool.find((p) => !p.watched && fresh(p)) ?? pool.find(video) ?? pool[0];
  return (lead ? [lead, ...members.filter((p) => p !== lead)] : members).map((item) => ({ key: item.key, item }));
}
