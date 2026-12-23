// Videos and photos for Home: what members posted, topped up with official videos (lib/officialVideos.ts).
import { eventCitySql, type CityId } from "./cities";
import { db } from "./db";
import { cityToday } from "./dates";
import { mixMedia, MAX_POSTS, type HomeMedia, type HomePost } from "./homeMix";
import { liveVideos, OFFICIAL_VIDEOS, type VideoCard, type VideoEvent } from "./officialVideos";
import { postCards } from "./reels";
import { rankPosts, watchedPosts } from "./rankPosts";
import { followingIds, reelsFeed } from "./social";
import { currentMovies, upcomingGames } from "./watch";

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
  const best = (await rankPosts(viewerId, posts, following, watched)).slice(0, o.most);
  return (await postCards(viewerId, best)).filter((c): c is HomePost => c.kind === "post").map((c) => ({ ...c, watched: watched.has(c.key) }));
}

async function videoEvents(city: CityId, today: string): Promise<VideoEvent[]> {
  const ids = OFFICIAL_VIDEOS.flatMap((v) => ("event" in v.to ? [v.to.event] : []));
  const starts = OFFICIAL_VIDEOS.flatMap((v) => ("nextEvent" in v.to ? [`${v.to.nextEvent}%`] : []));
  if (!ids.length && !starts.length) return [];
  const rows = await (await db()).query(
    `select e.id, e.title, to_char(e.starts_on, 'YYYY-MM-DD') as date, e.venue, e.time_text from city_events e
      where e.status = 'published' and e.starts_on >= $1 and (e.id = any($2::text[]) or e.title like any($3::text[])) and ${eventCitySql(city, "e.id")}`,
    [today, ids, starts],
  );
  return rows.map((r) => ({ id: r.id, title: r.title, date: r.date, venue: r.venue ?? "", time: r.time_text ?? "" }));
}

/** Every official video with something still coming up in this city, soonest first, movies and the rest in turn. `about` says what it's for. */
export async function officialVideos(city: CityId): Promise<VideoCard[]> {
  const today = cityToday();
  return liveVideos({ today, events: await videoEvents(city, today), movies: currentMovies(today), games: upcomingGames(today) });
}

export async function homeMedia(viewerId: string, city: CityId, refreshed = 0, from?: string): Promise<HomeMedia[]> {
  const [posts, videos] = await Promise.all([memberPosts(viewerId, { days: DAYS, most: MAX_POSTS, refreshed: refreshed > 0 }), officialVideos(city)]);
  return mixMedia(posts, videos, { viewerId, today: `${cityToday()}${refreshed || ""}`, from });
}
