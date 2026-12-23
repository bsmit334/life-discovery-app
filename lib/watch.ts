// Watch parties: a game on TV or a new movie, with friends. The dates are researched by hand from the
// leagues' and studios' own schedules (lib/data/watch.json) and carry the day they were checked.
// A watch party is an ordinary plan with friends (lib/friends.ts), so invites, posters, group chats and
// alerts all work. The host's address goes to lib/planHome.ts and never into the plan itself.
import raw from "./data/watch.json";
import kindsRaw from "./data/place-kinds.json";
import { AppError } from "./errors";
import { addressLine, cleanPlace, placeLine } from "./place";
import { CITIES, type CityId } from "./cities";
import { km } from "./geo";
import { addDays, cityToday } from "./going";
import { db } from "./db";
import { createPlan, getPlan, listFriends, type GroupPlan } from "./friends";
import { clock } from "./nightKinds";
import { addNight, addOption, type Ref } from "./planStops";
import { saveHome } from "./planHome";
import { allPublished } from "./services";
import { minutes, movieTitle, partyTitle, startLine, type Game, type Movie, type WatchPlace } from "./watchKinds";
import type { Activity } from "./types";

export const WATCH_CHECKED = raw.checked;
export const GAMES = raw.games as Game[];
export const MOVIES = raw.movies as Movie[];

/** A movie stays on the list for about as long as it's likely to be in cinemas. */
const IN_CINEMAS_DAYS = 42;
const nowMinutes = () => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number);
  return h * 60 + m;
};
/** Games that haven't finished: today's stay up until about three hours after they start. */
export const upcomingGames = (today = cityToday(), minute = nowMinutes()): Game[] =>
  GAMES.filter((g) => g.date > today || (g.date === today && (!g.time || minutes(g.time) + 180 > minute)));
export const currentMovies = (today = cityToday()): Movie[] => MOVIES.filter((m) => addDays(m.date, IN_CINEMAS_DAYS) >= today);

// ---------- places to watch ----------

// Working cinemas that show new releases. The map data also has closed ones and film clubs, so this is a list.
const CINEMAS: Record<CityId, string[]> = {
  london: ["osm_way_458294133", "osm_way_122862190", "osm_node_1557475212", "spot_d9a51b74a2af4d26"],
  toronto: ["tor_osm_9fbe31e5417d4f28", "tor_osm_dc8458f61d3e4bf2", "tor_osm_d2b39e93d6d24fbb", "tor_osm_3288bb77603044c9"],
};
const isSportsBar = (a: Activity) => (kindsRaw as Record<string, string[]>)[a.id]?.includes("Sports bar");
const ref = (a: Activity): Ref => ({ kind: "place", id: a.id, title: a.title });

export async function cinemasIn(city: CityId): Promise<Ref[]> {
  const all = new Map((await allPublished(city)).map((a) => [a.id, a]));
  return CINEMAS[city].map((id) => all.get(id)).filter((a): a is Activity => !!a).map(ref);
}
/** The sports bars closest to downtown. We don't know what they're showing, so plans say to call ahead. */
export async function sportsBarsIn(city: CityId, n = 4): Promise<Ref[]> {
  const c = CITIES[city].center;
  return (await allPublished(city)).filter((a) => isSportsBar(a) && a.lat != null && a.lng != null)
    .sort((a, b) => km(c, a as { lat: number; lng: number }) - km(c, b as { lat: number; lng: number })).slice(0, n).map(ref);
}

// ---------- making one ----------

export interface WatchInput {
  gameId?: unknown; movieId?: unknown;
  /** Anything that isn't on our lists: a season finale, a playoff game, an old favourite. */
  title?: unknown; date?: unknown;
  place?: unknown;
  /** Nights to vote on, for the cinema. */
  dates?: unknown;
  /** When people should arrive, in minutes from midnight. */
  arrive?: unknown;
  /** Somewhere of their own, when it isn't home, a bar we suggest or a cinema. It shows on the invite. */
  somewhere?: unknown;
  /** A bar or cinema of their own to put in the vote. */
  own?: unknown;
  bring?: unknown; address?: unknown; unit?: unknown; detail?: unknown; invite?: unknown;
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const day = (v: unknown): v is string => typeof v === "string" && DATE.test(v) && !Number.isNaN(Date.parse(v));
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const sentence = (s: string) => (s && !/[.!?]$/.test(s) ? `${s}.` : s);

export async function createWatchParty(userId: string, input: WatchInput, city: CityId): Promise<GroupPlan> {
  const today = cityToday();
  const game = input.gameId ? GAMES.find((g) => g.id === input.gameId) : undefined;
  const movie = input.movieId ? MOVIES.find((m) => m.id === input.movieId) : undefined;
  if ((input.gameId && !game) || (input.movieId && !movie)) throw new AppError(404, "That isn't on the list any more.");
  const own = text(input.title, 80);
  if (!game && !movie && own.length < 2) throw new AppError(400, "What are you watching?");
  const place: WatchPlace = movie ? "cinema" : input.place === "bar" || input.place === "other" || (input.place === "cinema" && !game) ? input.place : "home";

  const picked = game ? [game.date] : [...new Set((Array.isArray(input.dates) ? input.dates : [input.date]).filter(day))].sort();
  const last = addDays(today, 370);
  if (!picked.length) throw new AppError(400, "Pick a day first.");
  if (picked.length > 4) throw new AppError(400, "Pick up to 4 nights to vote on.");
  if (picked.length > 1 && place !== "cinema") throw new AppError(400, "Pick one day.");
  if (picked[0] < today || picked.at(-1)! > last) throw new AppError(400, "Pick a day that's coming up.");
  if (movie && picked[0] < movie.date) throw new AppError(400, `${movie.title} isn't out until later. Pick a day after it opens.`);

  const street = place === "home" ? text(input.address, 160) : "";
  const address = street && addressLine({ address: street, unit: text(input.unit, 40) }).slice(0, 160);
  const somewhere = place === "other" ? cleanPlace(input.somewhere) : null;
  if (place === "other" && !somewhere) throw new AppError(400, "Where are you watching?");
  if (street && street.length < 5) throw new AppError(400, "Add the full address, or leave it for later.");
  const arrive = Number(input.arrive);
  const timeText = Number.isInteger(arrive) && arrive >= 0 && arrive < 24 * 60 ? clock(arrive) : "";
  const bring = sentence(text(input.bring, 120));
  // The note shows on the public invite, so nothing private goes in it.
  const note = [
    game && sentence(startLine(game)),
    somewhere && sentence(`At ${placeLine(somewhere)}`),
    (place === "home" || place === "other") && bring && `Bring: ${bring}`,
    place === "bar" && "Call ahead to check they're showing it.",
    place === "cinema" && "Check showtimes before you book.",
  ].filter(Boolean).join(" ");
  const what = game?.title ?? movie?.title ?? own;
  const title = (place === "cinema" ? movieTitle(what) : partyTitle(what)).slice(0, 120);

  const mates = new Set((await listFriends(userId)).map((f) => f.username));
  const invite = (Array.isArray(input.invite) ? input.invite : []).filter((x): x is string => typeof x === "string" && mates.has(x.toLowerCase())).slice(0, 30);
  const plan = await createPlan(userId, { title, planDate: picked.length === 1 ? picked[0] : undefined, timeText, note, invite });

  if (place === "home") {
    // Before the table exists the page asks the host to send the address themselves.
    if (address) await saveHome(userId, plan.id, { address, detail: input.detail }).catch((e) => { if (!(e instanceof AppError)) throw e; });
  } else if (place !== "other") {
    const ideas = place === "bar" ? await sportsBarsIn(city) : await cinemasIn(city);
    await addNight(userId, plan.id, { nights: picked, stops: [{ kind: place === "bar" ? "drinks" : "activity", timeText, ideas }] });
    const own = text(input.own, 80);
    if (own) {
      const [stop] = await (await db()).query("select id from plan_stops where plan_id = $1 and kind <> 'when' order by position limit 1", [plan.id]);
      if (stop) await addOption(userId, plan.id, { stopId: stop.id, title: own });
    }
  }
  return (await getPlan(plan.id, userId))!;
}
