// The order of videos and photos on Home. Pure, so it can be tested without a database.
import type { VideoCard } from "./officialVideos";
import type { SectionPick } from "./homeSections";
import type { CardRec } from "./recommend";
import type { ReelItem } from "./reels";

export type HomePost = Extract<ReelItem, { kind: "post" }>;
export type HomeMedia = ({ kind: "post"; key: string } & { item: HomePost }) | { kind: "official"; key: string; video: VideoCard };

/** An event in one of Home's sideways rows. */
export interface HomeEvent { id: string; title: string; startsOn: string; endsOn?: string; venue: string; priceText?: string; photo: string }
/** What loads as you keep scrolling (lib/homeMore.ts). `done`: that was the last of it. */
export interface HomeMore { cards: CardRec[]; media: HomeMedia | null; events: HomeEvent[]; section: SectionPick | null; done: boolean }

/** Members' posts come first. Until there are this many, an official video or two fills in. */
export const MEDIA_SLOTS = 8;
/** Never more official videos than this on Home, however few posts there are. */
export const MAX_OFFICIAL = 2;
/** With plenty of members' posts it can hold a few more, all of them members'. The rest come as you scroll. */
export const MAX_POSTS = 12;
/** A post older than this isn't news, so a newer one opens the page if there is one. */
const FRESH_DAYS = 14;

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * Members first, with two official videos at most, and none once there are plenty of posts. The first card is a
 * member's fresh post when there is one, then any other member's post, and an official video only when nobody else has
 * posted. `from` is what the page opened with before they refreshed: something else opens it now, if there is anything.
 */
export function mixMedia(posts: HomePost[], videos: VideoCard[], o: { viewerId: string; today: string; now?: number; from?: string }): HomeMedia[] {
  const now = o.now ?? Date.now();
  // Your own posts are here too, just never as the first thing you see.
  const fresh = (p: HomePost) => !p.watched && p.post.author.id !== o.viewerId && now - Date.parse(p.post.createdAt) < FRESH_DAYS * 86400000;
  const members = posts.slice(0, MAX_POSTS);
  const spare = Math.min(MAX_OFFICIAL, Math.max(0, MEDIA_SLOTS - members.length));
  const post = (item: HomePost): HomeMedia => ({ kind: "post", key: item.key, item });
  const official = (video: VideoCard): HomeMedia => ({ kind: "official", key: video.yt, video });

  const others = members.filter((p) => p.post.author.id !== o.viewerId), other = (p: HomePost) => p.key !== o.from;
  const lead = others.find((p) => fresh(p) && other(p)) ?? others.find(other) ?? others[0];
  let rest = videos;
  const out: HomeMedia[] = [];
  if (lead) out.push(post(lead));
  else if (spare) {
    const openers = videos.filter((v) => v.first);
    const all = openers.length ? openers.slice(0, 4) : videos.slice(0, 1), changed = all.filter((v) => v.yt !== o.from);
    const pool = changed.length ? changed : all;
    const pick = pool[hash(o.viewerId + o.today) % (pool.length || 1)];
    if (pick) { out.push(official(pick)); rest = videos.filter((v) => v !== pick); }
  }
  // Then one of each in turn, until one side runs out.
  const a = members.filter((p) => p !== lead).map(post);
  const b = rest.slice(0, spare - (out[0]?.kind === "official" ? 1 : 0)).map(official);
  while (a.length || b.length) {
    if (a.length) out.push(a.shift()!);
    if (b.length) out.push(b.shift()!);
  }
  return out;
}
