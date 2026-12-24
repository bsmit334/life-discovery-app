// Official videos for Home while members' own videos are few: trailers, music videos and highlights from the
// people who made them, played in YouTube's own player. Each one is here because it leads to something with a
// date on it (a show in town, a movie that's out, a game to watch), and it drops off by itself once that's over.
// Members' posts always come first and push these out one for one (lib/homeMix.ts).
// To retire them all: empty this list.
//
// Adding one: only from the channel of the artist, studio, league, venue or festival itself, never a re-upload.
// Check who posted it at https://www.youtube.com/oembed?url=<the video's address>.
import type { Game, Movie } from "./watchKinds";

export interface OfficialVideo {
  /** YouTube's id. */ yt: string;
  /** The channel it's on, as YouTube shows it. */ by: string;
  /** What it shows, in a few words. */ what: string;
  /** Filmed upright, for a phone. */ tall?: boolean;
  /** Fine as the very first thing someone sees: quick, upright and for everyone. */ first?: boolean;
  /** What it leads to: one event, a team's next home game, a movie, or a game on TV. */
  to: { event: string } | { nextEvent: string } | { movie: string } | { nextGame: string };
}

export const OFFICIAL_VIDEOS: OfficialVideo[] = [
  { yt: "qyJ7uvMK_Ns", by: "Warner Bros.", what: "Trailer", tall: true, first: true, to: { movie: "m_dune-part-three" } },
  { yt: "X6WHeELjKoM", by: "PlayStation", what: "Trailer", to: { movie: "m_jumanji-open-world" } },
  { yt: "r3UVM82zyjg", by: "Paramount Pictures", what: "Trailer", tall: true, first: true, to: { movie: "m_children-of-blood-and-bone" } },
  { yt: "cmjpadVj-Vk", by: "Focus Features", what: "Trailer", to: { movie: "m_werwulf" } },
  { yt: "Fso81Ypg9T4", by: "Warner Bros.", what: "Trailer", to: { movie: "m_remain" } },
  { yt: "KK8PLym1rzE", by: "IIHF", what: "Get hyped: Canada", to: { nextGame: "Canada vs " } },
  { yt: "ZXgQkJgijfE", by: "London Knights", what: "October highlights", to: { nextEvent: "London Knights vs." } },
  { yt: "hy_dY-h3etY", by: "Harlem Globetrotters", what: "A Globetrotters play", tall: true, first: true, to: { event: "cev_b4a4f8307b" } },
  { yt: "ypt-863m2Rc", by: "Just For Laughs", what: "Gerry Dee talks to the crowd", tall: true, to: { event: "cev_f4468df926" } },
  { yt: "Wh2AEwOtFHA", by: "KTTunstallVEVO", what: "Suddenly I See", to: { event: "cev_02a3ddabd1" } },
  { yt: "IPQtgqSVeYU", by: "SimplePlan", what: "Iconic", to: { event: "cev_ac20f21c58" } },
  { yt: "o9b4v2Vc3FM", by: "ValleyVEVO", what: "Vending Machine", to: { event: "cev_ded9805f62" } },
  { yt: "Sf73y9GrJ4I", by: "DexterMoonrocksVEVO", what: "Freakin' Out", to: { event: "cev_5254b771cd" } },
  { yt: "r2RALs-uTI0", by: "Brit Floyd", what: "Pigs, live", to: { event: "cev_2126eb6e84" } },
  { yt: "DxWnnCqta0c", by: "Death From Above 1979", what: "Caught Up", to: { event: "cev_18d6d8d257" } },
  { yt: "4QnyW45e9fM", by: "KameronMarloweVEVO", what: "Strangers, with Ella Langley", to: { event: "cev_c3c841a8fa" } },
  { yt: "cOzoSZxW6ns", by: "Saint Levant", what: "1001 Nights", to: { event: "cev_5d4e2201c8" } },
];

/** An official video with the thing it leads to. */
export interface VideoCard {
  yt: string; by: string; what: string; tall: boolean; first: boolean;
  title: string; /** YYYY-MM-DD: when it's on, or when a movie opened. */ date: string;
  /** "Sun, Feb 7 · Canada Life Place" */ facts: string;
  href: string; /** What the button says. */ go: string;
  /** The event, movie or game it leads to. */ about: { kind: "event" | "movie" | "game"; id: string };
}
export interface VideoEvent { id: string; title: string; date: string; venue: string; time: string }

const DAY = new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric" });
const day = (d: string) => DAY.format(new Date(`${d}T12:00:00`));
/** A movie gets a place a few weeks before it opens, not half a year. */
const MOVIE_AHEAD_DAYS = 30;

/** The videos whose event, movie or game is still coming up, soonest first, movies and the rest in turn. All lists hold only what's still on. */
export function liveVideos(now: { today: string; events: VideoEvent[]; movies: Movie[]; games: Game[] }, videos = OFFICIAL_VIDEOS): VideoCard[] {
  const until = new Date(Date.parse(`${now.today}T12:00:00Z`) + MOVIE_AHEAD_DAYS * 86400000).toISOString().slice(0, 10);
  const next = <T extends { title: string; date: string }>(xs: T[], start: string) => xs.filter((x) => x.title.startsWith(start)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const out: VideoCard[] = [];
  for (const { to, ...v } of videos) {
    const base = { yt: v.yt, by: v.by, what: v.what, tall: !!v.tall, first: !!v.first };
    if ("movie" in to) {
      const m = now.movies.find((x) => x.id === to.movie);
      if (m && m.date <= until) out.push({ ...base, title: m.title, date: m.date, facts: m.date <= now.today ? "In theatres now" : `In theatres ${day(m.date)}`, href: `/watch/new?movie=${m.id}`, go: "Go with friends", about: { kind: "movie", id: m.id } });
    } else if ("nextGame" in to) {
      const g = next(now.games, to.nextGame);
      if (g) out.push({ ...base, title: g.title, date: g.date, facts: [day(g.date), g.on && `on ${g.on}`].filter(Boolean).join(" · "), href: `/watch/new?game=${g.id}`, go: "Watch it together", about: { kind: "game", id: g.id } });
    } else {
      const e = "event" in to ? now.events.find((x) => x.id === to.event) : next(now.events, to.nextEvent);
      if (e) out.push({ ...base, title: e.title, date: e.date, facts: [day(e.date), e.time, e.venue].filter(Boolean).join(" · "), href: `/events/${e.id}`, go: "See the event", about: { kind: "event", id: e.id } });
    }
  }
  // Movies already out count as today, so an old release doesn't sit in front of tonight's game.
  const soon = (c: VideoCard) => (c.date < now.today ? now.today : c.date);
  out.sort((a, b) => soon(a).localeCompare(soon(b)));
  // Take turns between movies and things in town, so the feed never turns into a row of trailers.
  const movies = out.filter((c) => c.about.kind === "movie"), rest = out.filter((c) => c.about.kind !== "movie");
  return Array.from({ length: Math.max(movies.length, rest.length) }, (_, i) => [rest[i], movies[i]]).flat().filter(Boolean);
}
