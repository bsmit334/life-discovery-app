// Videos and photos for Home: what members posted, topped up with official videos (lib/officialVideos.ts).
import { eventCitySql, type CityId } from "./cities";
import { db } from "./db";
import { cityToday } from "./dates";
import { mixMedia, MAX_POSTS, type HomeMedia, type HomePost } from "./homeMix";
import { liveVideos, OFFICIAL_VIDEOS, type VideoEvent } from "./officialVideos";
import { postCards } from "./reels";
import { reelsFeed } from "./social";
import { currentMovies, upcomingGames } from "./watch";

const DAYS = 60;

/** Real members' recent posts, by the same rules as Reels (blocks, new accounts, hidden posts). Demo posts stay out. */
async function memberPosts(viewerId: string): Promise<HomePost[]> {
  const posts = await reelsFeed(viewerId, {
    limit: MAX_POSTS,
    where: (from) => ({ sql: `not p.is_demo and not u.is_demo and p.created_at > now() - make_interval(days => $${from})`, params: [DAYS] }),
  });
  return (await postCards(viewerId, posts)).filter((c): c is HomePost => c.kind === "post");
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

export async function homeMedia(viewerId: string, city: CityId): Promise<HomeMedia[]> {
  const today = cityToday();
  const [posts, events] = await Promise.all([memberPosts(viewerId), videoEvents(city, today)]);
  return mixMedia(posts, liveVideos({ today, events, movies: currentMovies(today), games: upcomingGames(today) }), { viewerId, today });
}
