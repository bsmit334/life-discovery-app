// Videos and photos for Home: only what people posted on Lively, videos first. Never a video from outside.
import { db } from "./db";
import { cityToday } from "./dates";
import { mixMedia, videosLead, MAX_POSTS, type HomeMedia, type HomePost } from "./homeMix";
import { postCards } from "./reels";
import { rankPosts, watchedPosts } from "./rankPosts";
import { followingIds, reelsFeed } from "./social";

const DAYS = 60;

/** Real members' recent posts, by the same rules as Reels (blocks, new accounts, hidden posts). Demo posts stay out. */
export async function memberPosts(viewerId: string, o: { days: number; most: number; skip?: Set<string>; /** They asked for a fresh feed, so today's watching counts too. */ refreshed?: boolean } = { days: DAYS, most: MAX_POSTS }): Promise<HomePost[]> {
  const skip = [...(o.skip ?? [])];
  const posts = await reelsFeed(viewerId, {
    limit: Math.max(o.most, 12) * 3,
    where: (from) => ({ sql: `not p.is_demo and not u.is_demo and p.created_at > now() - make_interval(days => $${from}) and not (p.id = any($${from + 1}::text[]))`, params: [o.days, skip] }),
  });
  // Watched today still counts as new until tomorrow, so the page holds still when they come back to it.
  const [following, watched] = await Promise.all([followingIds(viewerId), watchedPosts(viewerId, posts, o.refreshed ? undefined : cityToday())]);
  const best = videosLead(await rankPosts(viewerId, posts, following, watched), watched).slice(0, o.most);
  return (await postCards(viewerId, best)).filter((c): c is HomePost => c.kind === "post").map((c) => ({ ...c, watched: watched.has(c.key) }));
}

export async function homeMedia(viewerId: string, refreshed = 0, from?: string): Promise<HomeMedia[]> {
  return mixMedia(await memberPosts(viewerId, { days: DAYS, most: MAX_POSTS, refreshed: refreshed > 0 }), { viewerId, from });
}
