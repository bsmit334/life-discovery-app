// The order of members' posts in Reels and on Home: recent, from people you follow, and about things you like.
// Paid posts are added afterwards by lib/placements.ts and never go through here, so paying can't change this order.
import { db } from "./db";
import { getPreferences } from "./services";
import { aboutPosts } from "./social";
import { tasteOf, toldTopics, varied } from "./taste";
import { topicsOf, type About } from "./topics";
import type { PostView, Preferences } from "./types";

/** What a post loses for each day it's been up. Ten days old needs about one more save's worth of interest. */
const PER_DAY = 0.12;
const FOLLOWING = 1.2;
const SAME_PERSON = 0.8;
/** Already watched: behind nearly everything they haven't. */
const WATCHED = 3;

/** Pure, so it's easy to test. `posts` come newest first; the ones real people filmed stay ahead of samples. */
export function orderPosts<P extends PostView>(posts: P[], about: Map<string, About>, prefs: Pick<Preferences, "interests" | "learned" | "curiousAbout" | "typicalDay">, following: Set<string>, now = Date.now(), watched = new Set<string>()): P[] {
  const told = toldTopics(prefs);
  const scored = posts.map((p) => {
    const a = about.get(p.id) ?? {};
    const days = Math.max(0, (now - Date.parse(p.createdAt)) / 864e5);
    // Taste can lift a post by about a month, not bury the newest ones for good.
    const fit = Math.max(-1.5, Math.min(3.5, tasteOf(a, prefs).score + (topicsOf(a).some((t) => told.has(t)) ? 1 : 0)));
    return { p, score: fit + (following.has(p.userId) ? FOLLOWING : 0) - days * PER_DAY + (p.mediaKind === "video" && !p.isDemo ? 1 : 0) - (p.isDemo ? 20 : 0) - (watched.has(p.id) ? WATCHED : 0) };
  }).sort((x, y) => y.score - x.score);
  return varied(scored, (x) => x.score, (x) => x.p.userId, SAME_PERSON).map((x) => x.p);
}

export async function rankPosts<P extends PostView>(viewerId: string, posts: P[], following: Set<string>, watched?: Set<string>): Promise<P[]> {
  if (viewerId === "guest" || posts.length < 2) return posts;
  const [prefs, about] = await Promise.all([getPreferences(viewerId), aboutPosts(posts)]);
  return orderPosts(posts, about, prefs, following, Date.now(), watched);
}

/** Which of these they've already watched for two seconds or more. `before`: only counting days before this one. */
export async function watchedPosts(viewerId: string, posts: PostView[], before?: string): Promise<Set<string>> {
  if (viewerId === "guest" || !posts.length) return new Set();
  const rows = await (await db()).query("select distinct post_id from post_views where viewer_id = $1 and post_id = any($2::text[]) and ($3::date is null or day < $3::date)", [viewerId, posts.map((p) => p.id), before ?? null]).catch(() => []);
  return new Set(rows.map((r) => r.post_id as string));
}
