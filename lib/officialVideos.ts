// Official videos on the cards of some events in Swipe: the artist's, team's or venue's own upload, played in YouTube's
// own player when someone presses play. Each belongs to a dated event and drops off once that's over.
// Not on Home or in Reels: those only show what people posted on Lively.
//
// Adding one: only from the channel of the artist, team, venue or festival itself, never a re-upload.
// Check who posted it at https://www.youtube.com/oembed?url=<the video's address>.
import { eventCitySql, type CityId } from "./cities";
import { cityToday } from "./dates";
import { db } from "./db";

export interface OfficialVideo {
  /** YouTube's id. */ yt: string;
  /** The channel it's on, as YouTube shows it. */ by: string;
  /** What it shows, in a few words. */ what: string;
  /** What it leads to: one event, or a team's next home game. */
  to: { event: string } | { nextEvent: string };
}

export const OFFICIAL_VIDEOS: OfficialVideo[] = [
  { yt: "ZXgQkJgijfE", by: "London Knights", what: "October highlights", to: { nextEvent: "London Knights vs." } },
  { yt: "hy_dY-h3etY", by: "Harlem Globetrotters", what: "A Globetrotters play", to: { event: "cev_b4a4f8307b" } },
  { yt: "ypt-863m2Rc", by: "Just For Laughs", what: "Gerry Dee talks to the crowd", to: { event: "cev_f4468df926" } },
  { yt: "Wh2AEwOtFHA", by: "KTTunstallVEVO", what: "Suddenly I See", to: { event: "cev_02a3ddabd1" } },
  { yt: "IPQtgqSVeYU", by: "SimplePlan", what: "Iconic", to: { event: "cev_ac20f21c58" } },
  { yt: "o9b4v2Vc3FM", by: "ValleyVEVO", what: "Vending Machine", to: { event: "cev_ded9805f62" } },
  { yt: "Sf73y9GrJ4I", by: "DexterMoonrocksVEVO", what: "Freakin' Out", to: { event: "cev_5254b771cd" } },
  { yt: "r2RALs-uTI0", by: "Brit Floyd", what: "Pigs, live", to: { event: "cev_2126eb6e84" } },
  { yt: "DxWnnCqta0c", by: "Death From Above 1979", what: "Caught Up", to: { event: "cev_18d6d8d257" } },
  { yt: "4QnyW45e9fM", by: "KameronMarloweVEVO", what: "Strangers, with Ella Langley", to: { event: "cev_c3c841a8fa" } },
  { yt: "cOzoSZxW6ns", by: "Saint Levant", what: "1001 Nights", to: { event: "cev_5d4e2201c8" } },
];

/** An official video with the event it leads to. */
export interface VideoCard { yt: string; by: string; what: string; title: string; eventId: string }
export interface VideoEvent { id: string; title: string; date: string }

/** The videos whose event is still coming up. `events` holds only what's still on. */
export function liveVideos(events: VideoEvent[], videos = OFFICIAL_VIDEOS): VideoCard[] {
  const soonest = [...events].sort((a, b) => a.date.localeCompare(b.date));
  return videos.flatMap(({ yt, by, what, to }) => {
    const e = soonest.find((x) => ("event" in to ? x.id === to.event : x.title.startsWith(to.nextEvent)));
    return e ? [{ yt, by, what, title: e.title, eventId: e.id }] : [];
  });
}

/** Every official video with its event still coming up in this city. */
export async function officialVideos(city: CityId): Promise<VideoCard[]> {
  const ids = OFFICIAL_VIDEOS.flatMap((v) => ("event" in v.to ? [v.to.event] : []));
  const starts = OFFICIAL_VIDEOS.flatMap((v) => ("nextEvent" in v.to ? [`${v.to.nextEvent}%`] : []));
  const rows = await (await db()).query(
    `select e.id, e.title, to_char(e.starts_on, 'YYYY-MM-DD') as date from city_events e
      where e.status = 'published' and e.starts_on >= $1 and (e.id = any($2::text[]) or e.title like any($3::text[])) and ${eventCitySql(city, "e.id")}`,
    [cityToday(), ids, starts],
  );
  return liveVideos(rows.map((r) => ({ id: r.id, title: r.title, date: r.date })));
}
