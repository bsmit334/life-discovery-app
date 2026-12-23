// Ideas for a night out: which places and events suit each stop, close enough together to walk.
// Everything suggested is a real listing or a dated event. We don't have opening hours for most
// places, so pages always say to check before going.
import { db } from "./db";
import { AppError } from "./errors";
import { CITIES, cityOfId, type CityId } from "./cities";
import { addDays, cityToday } from "./going";
import { createPlan, getPlan, listFriends, type GroupPlan } from "./friends";
import { allPublished } from "./services";
import { isSoldOut, listEvents, previewPhotosOn, getEvent, type CityEventView } from "./cityEvents";
import { everydayRank } from "./chains";
import { km } from "./geo";
import { searchActivities } from "./search";
import { geocode } from "./community";
import { addNight, addOption, addStop, editOption, eventMedia, spotSub, swapIdeas, venueOf, type Ref, type TypedSpot } from "./planStops";
import type { Pin } from "./planSpots";
import { readRange, sayRange } from "./ownRange";
import type { DateSpot } from "./dateKinds";
import { clock, hasIdeas, hop, leads, MAX_STOPS, minutesOf, startOf, STOP_KINDS, TIMES, VIBES, type Area, type SpotIdea, type StopKind } from "./nightKinds";
import type { Activity } from "./types";

type Point = { lat: number; lng: number };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 120;
const IDEAS = 3;
/** How far to look, in km, for something somebody asked for by name. */
const ASKED_REACH = 10;

// ---------- what kind of stop a place is ----------

const PLAY = new Set(["bowling", "bowling-games", "axe-throwing", "escape-room", "karaoke", "arcade", "games-food", "billiards", "bar-games", "board-games", "golf-simulators", "comedy", "comedy-club", "stand-up", "improv", "trampoline", "trampoline-park", "climbing", "climbing-gym", "bouldering", "cinema", "live-music", "bocce"]);
const LATE = new Set(["nightclub", "club-small-venue", "dancing", "karaoke"]);
const TREATS = new Set(["desserts & donuts", "ice cream", "bubble tea"]);
const WINTER = new Set([11, 12, 1, 2, 3]);
// Listings that are tagged as a night out but aren't one: halls for hire, agencies, adult clubs, and
// well-known places that closed years ago but are still in the map data.
const NOT_A_NIGHT = /gentlem[ea]n|strip club|spear?mint|banquet|casting|booking|wedding|stadium|training ground|meat packers|live nation|yacht|eventspace|newsletter|for mommies|children|kids|school|college|sound academy|guvernment|kathedral|silver dollar|festival|medieval faire|day trip/i;

/** What a listing is good for on a night out. The first one is its main use. */
export function stopKindsOf(a: Activity, month = 0): StopKind[] {
  if (a.lat == null || a.lng == null || a.placeKind === "trip" || a.isDemo || NOT_A_NIGHT.test(a.title)) return [];
  const has = (s: Set<string>) => a.tags.some((t) => s.has(t));
  const out: StopKind[] = [];
  if (a.placeKind === "eatery") {
    if (a.tags.includes("bar & pub") || a.tags.includes("brewery")) out.push("drinks");
    if (a.tags.includes("restaurant") || a.tags.includes("pub food")) out.push("food");
    if (has(TREATS)) out.push("sweet");
    return out;
  }
  if (a.placeKind === "shop" || a.placeKind === "gym") return [];
  if (has(PLAY) || (a.tags.includes("skating") && (!month || WINTER.has(month)))) out.push("activity");
  if (has(LATE)) out.push("dance");
  if (a.tags.includes("brewery") || a.tags.includes("taproom")) out.push("drinks");
  return out;
}

// ---------- areas ----------

const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Parts of the city with enough places to eat and drink to fill a night, busiest first. */
export function nightAreas(places: Activity[], city: CityId, max = 10): Area[] {
  const by = new Map<string, Activity[]>();
  for (const a of places) {
    if (a.placeKind !== "eatery" || !a.location || a.location === CITIES[city].name || !stopKindsOf(a).length) continue;
    by.set(a.location, [...(by.get(a.location) ?? []), a]);
  }
  const drinks = (list: Activity[]) => list.filter((a) => stopKindsOf(a).includes("drinks")).length;
  return [...by.entries()]
    .filter(([, list]) => list.length >= 8 && drinks(list) >= 2)
    .sort((a, b) => b[1].length + drinks(b[1]) * 3 - (a[1].length + drinks(a[1]) * 3))
    .slice(0, max)
    .map(([label, list]) => ({ id: slug(label), label, lat: mid(list.map((a) => a.lat!)), lng: mid(list.map((a) => a.lng!)) }));
}

// ---------- ideas ----------

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};
const LONG_RUN = 21; // a show can run three weeks; a light display that runs all winter isn't "on tonight"
const DAYTIME = /\b(am|a\.m\.|noon|morning)\b|sold out|\bjr\b|junior|youth|family|kids|day trip|matin[eé]e/i;

/** Shows, games and parties on one night that a group of friends could go to. */
function eventsFor(events: CityEventView[], date: string, places: Activity[], near: Point | null, seed: string): { e: CityEventView; at: Point }[] {
  const span = (e: CityEventView) => Math.round((Date.parse(e.endsOn ?? e.startsOn) - Date.parse(e.startsOn)) / 86400000);
  const like: Record<string, number> = { nightlife: 0.6, creative: 0.4, movement: 0.4, food: 0.3, community: 0.1 };
  return events
    .filter((e) => e.kind === "event" && e.startsOn <= date && (e.endsOn ?? e.startsOn) >= date && span(e) <= LONG_RUN && !DAYTIME.test(`${e.title} ${e.timeText}`))
    .map((e) => ({ e, at: e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : venueOf(e.venue, places) }))
    .filter((x): x is { e: CityEventView; at: Point } => x.at?.lat != null && x.at?.lng != null && (!near || km(near, x.at as Point) <= 12))
    .map((x) => ({ ...x, score: (like[x.e.category] ?? 0) + Math.min(x.e.going, 5) * 0.1 + hash(seed + x.e.id) * 0.3 }))
    .sort((a, b) => b.score - a.score);
}

export interface IdeaContext { city: CityId; places: Activity[]; events: CityEventView[]; date?: string; previews: boolean; saved: Set<string> }

export async function context(userId: string, city: CityId, date?: string): Promise<IdeaContext> {
  const [places, events, previews, rows] = await Promise.all([
    allPublished(city),
    date ? listEvents(userId, { city, from: date, to: date, limit: 200 }).catch(() => []) : Promise.resolve([]),
    previewPhotosOn(),
    (await db()).query("select activity_id from board_items where user_id = $1 and activity_id is not null", [userId]),
  ]);
  return { city, places, events, date, previews, saved: new Set(rows.map((r) => String(r.activity_id))) };
}

export const placeIdea = (a: Activity, near: Point | null): SpotIdea => ({ kind: "place", id: a.id, title: a.title, sub: spotSub(a), media: a.media, near: near && a.lat != null ? hop(km(near, { lat: a.lat, lng: a.lng! })) : undefined });

/**
 * Up to `n` spots for one kind of stop, near a point, no two alike. Close beats good, good beats
 * random, and something a person already saved gets a nudge. On a set night, events come first for
 * "Something to do".
 */
export function ideasFor(ctx: IdeaContext, kind: StopKind, near: Point, o: {
  skip?: Set<string>; seed?: string; n?: number;
  /** Adds to a place's score. Anything given a boost over 1 was asked for by name ("sushi"), so it's looked for further away and can repeat. */
  boost?: (a: Activity) => number;
  /** Leaves places out altogether. */
  only?: (a: Activity) => boolean;
  /** Leave events out: the page shows them somewhere else. */
  noEvents?: true;
} = {}): SpotIdea[] {
  const { skip = new Set<string>(), seed = "", n = IDEAS } = o;
  if (!hasIdeas(kind)) return [];
  const out: SpotIdea[] = [];
  if (kind === "activity" && ctx.date && !o.noEvents) {
    for (const x of eventsFor(ctx.events, ctx.date, ctx.places, near, seed)) {
      if (out.length >= Math.ceil(n / 2) || skip.has(x.e.id)) continue;
      out.push({ kind: "event", id: x.e.id, title: x.e.title, sub: ["That night", x.e.venue, x.e.timeText].filter(Boolean).join(" · "), media: eventMedia(x.e, ctx.places, ctx.previews), near: hop(km(near, x.at)) });
    }
  }
  const month = ctx.date ? Number(ctx.date.slice(5, 7)) : Number(cityToday().slice(5, 7));
  // There are far fewer places to bowl than to eat, so look further for them.
  const reach = kind === "activity" ? 3 : kind === "dance" ? 2.5 : 1.2;
  const pool = ctx.places
    .filter((a) => !skip.has(a.id) && stopKindsOf(a, month).includes(kind) && (!o.only || o.only(a)))
    .map((a) => ({ a, d: km(near, { lat: a.lat!, lng: a.lng! }), boost: o.boost?.(a) ?? 0 }));
  let r = reach;
  while (r < 12 && pool.filter((x) => x.d <= r).length < n * 2) r *= 1.6;
  const ranked = pool
    .filter((x) => x.d <= (x.boost > 1 ? Math.max(r, ASKED_REACH) : r))
    .map(({ a, d, boost }) => {
      const main = spotSub(a).split(" · ")[0].toLowerCase();
      const checked = a.permission !== "listing" || a.tags.includes("verified") || !!a.website;
      const score = a.quality * 0.6 + (checked ? 0.35 : 0) + (ctx.saved.has(a.id) ? 0.4 : 0) - (d / r) * 0.5 - (kind === "food" && everydayRank(main) ? 0.2 : 0) - (kind === "drinks" && !a.tags.includes("drinks") ? 0.05 : 0) + hash(seed + a.id) * 0.45 + boost;
      return { a, main, score, asked: boost > 1 };
    })
    .sort((x, y) => y.score - x.score);
  const seen = new Set<string>();
  const names = new Set(out.map((x) => x.title.toLowerCase()));
  for (const strict of [true, false]) {
    for (const x of ranked) {
      if (out.length >= n) break;
      const name = x.a.title.toLowerCase();
      if (names.has(name) || (strict && kind !== "drinks" && kind !== "dance" && !x.asked && seen.has(x.main))) continue;
      names.add(name);
      seen.add(x.main);
      out.push(placeIdea(x.a, near));
    }
  }
  return out;
}

// ---------- making a night ----------

export interface NightInput {
  dates?: unknown; start?: unknown; vibe?: unknown; area?: unknown; dry?: unknown;
  /** Build the night around one place or event. */
  activityId?: unknown; eventId?: unknown;
  invite?: unknown; title?: unknown;
  /** A part of town, cross street or place to stay near, typed in. Used instead of `area`. */
  near?: unknown;
  /** The person's own list of stops, instead of a mood: { kind, label?, timeText, spot? }. */
  stops?: unknown;
  /** What each person wants to spend, "30-60" or "30+". Everyone in the plan sees it. */
  budget?: unknown;
}

const said = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** A pin for a typed-in address, for walking times and the map. Homes are never looked up. */
export const pinFor = async (spot: TypedSpot, city: CityId): Promise<Pin> => (spot.home === true || !said(spot.address, 160) ? null : geocode(said(spot.address, 160), city));

/** "Masonville" or "Adelaide and Oxford": one of our places by that name, or wherever the map finds it. */
async function placeNamed(text: string, places: Activity[], city: CityId): Promise<Area> {
  const t = text.toLowerCase();
  const area = nightAreas(places, city, 50).find((a) => a.label.toLowerCase() === t);
  if (area) return area;
  const a = places.find((x) => x.lat != null && x.placeKind !== "trip" && x.title.toLowerCase() === t);
  const at = a ? { lat: a.lat!, lng: a.lng! } : await geocode(text, city);
  if (!at) throw new AppError(400, `We couldn't find "${text}" in ${CITIES[city].name}. Try a cross street, a neighbourhood or a place.`);
  return { id: "", label: text, ...at };
}

interface OwnStop { kind: StopKind; label: string; timeText: string; spot?: TypedSpot; pin: Pin }
async function ownStops(v: unknown, city: CityId): Promise<OwnStop[]> {
  if (!Array.isArray(v) || !v.length) return [];
  if (v.length > MAX_STOPS) throw new AppError(400, `${MAX_STOPS} stops is plenty for one night.`);
  const list = await Promise.all(v.map(async (s): Promise<OwnStop> => {
    if (!s || !(STOP_KINDS as readonly unknown[]).includes(s.kind)) throw new AppError(400, "Pick what kind of stop it is.");
    const spot = s.spot && typeof s.spot === "object" && (said(s.spot.title, 80) || said(s.spot.address, 160)) ? (s.spot as TypedSpot) : undefined;
    return { kind: s.kind, label: said(s.label, 40), timeText: minutesOf(said(s.timeText, 40)) === null ? "" : said(s.timeText, 40), spot, pin: spot ? await pinFor(spot, city) : null };
  }));
  // In order of time. A list with an untimed stop stays the way it was put together.
  return list.every((s) => s.timeText) ? list.sort((a, b) => minutesOf(a.timeText)! - minutesOf(b.timeText)!) : list;
}

/** The place or event a night is built around, with what it's good for and where it is. */
export async function anchorFor(userId: string, input: { activityId?: unknown; eventId?: unknown }, city: CityId) {
  if (typeof input.eventId === "string" && input.eventId) {
    const e = await getEvent(input.eventId, userId);
    if (!e || e.status !== "published") return null;
    const c = cityOfId(e.id) === "any" ? city : (cityOfId(e.id) as CityId);
    const places = await allPublished(c);
    const at = e.lat != null && e.lng != null ? { lat: e.lat, lng: e.lng } : venueOf(e.venue, places);
    const date = e.startsOn > cityToday() ? e.startsOn : undefined;
    return { city: c, ref: { kind: "event", id: e.id, title: e.title } as Ref, stop: "activity" as StopKind, at: at?.lat != null ? { lat: at.lat, lng: at.lng! } : null, date, oneDay: !e.endsOn || e.endsOn === e.startsOn, timeText: startOf(e.timeText, e.title) ?? "", sub: [e.venue, e.timeText].filter(Boolean).join(" · "), media: eventMedia(e, places, await previewPhotosOn()) };
  }
  if (typeof input.activityId === "string" && input.activityId) {
    const c = cityOfId(input.activityId) === "any" ? city : (cityOfId(input.activityId) as CityId);
    const a = (await allPublished(c)).find((x) => x.id === input.activityId);
    if (!a) return null;
    const stop = stopKindsOf(a)[0] ?? (a.placeKind === "eatery" ? "food" : a.lat != null ? "activity" : "other");
    return { city: c, ref: { kind: "place", id: a.id, title: a.title } as Ref, stop: stop as StopKind, at: a.lat != null ? { lat: a.lat, lng: a.lng! } : null, date: undefined, oneDay: false, timeText: "", sub: spotSub(a), media: a.media };
  }
  return null;
}

/** The stops around one spot: food before a show, a drink after dinner. */
const AROUND: Record<StopKind, StopKind[]> = { food: ["food", "drinks"], activity: ["food", "activity", "drinks"], drinks: ["food", "drinks"], dance: ["food", "drinks", "dance"], sweet: ["food", "sweet"], other: ["food", "other"] };

/** "Friday night out", or "New Year's Eve" when it is. */
function nameFor(dates: string[]): string {
  if (dates.length !== 1) return "Night out";
  if (dates[0].endsWith("-12-31")) return "New Year's Eve";
  return `${new Date(`${dates[0]}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", timeZone: "UTC" })} night out`;
}

/** Two taps to a whole night: pick when and what kind, and every stop comes with spots to vote on. */
export async function planNight(userId: string, input: NightInput, browsing: CityId): Promise<GroupPlan> {
  const today = cityToday();
  const dates = [...new Set((Array.isArray(input.dates) ? input.dates : []).filter((d): d is string => typeof d === "string" && DATE.test(d) && !Number.isNaN(Date.parse(d))))].sort();
  if (!dates.length) throw new AppError(400, "Pick a night first.");
  if (dates.length > 4) throw new AppError(400, "Pick up to 4 nights to vote on.");
  if (dates[0] < today || dates.at(-1)! > addDays(today, MAX_DAYS)) throw new AppError(400, "Pick a night in the next few months.");
  const around = input.activityId || input.eventId ? await anchorFor(userId, input, browsing) : null;
  if ((input.activityId || input.eventId) && !around) throw new AppError(404, "That spot isn't available any more.");
  const vibe = VIBES.find((v) => v.id === input.vibe) ?? VIBES[0];
  const dry = input.dry === true;
  const start = TIMES.includes(Number(input.start)) ? Number(input.start) : 19 * 60;
  const city = around?.city ?? browsing;

  const ctx = await context(userId, city, dates.length === 1 ? dates[0] : undefined);
  const areas = nightAreas(ctx.places, city);
  const seed = `${userId}:${dates[0]}:${Date.now()}`;
  // "Surprise us" picks one of the five busiest areas.
  const chosen = around ? [] : await ownStops(input.stops, city);
  const near0 = said(input.near, 80);
  const pinned = chosen.find((s) => s.pin)?.pin;
  const area = around?.at ? null : near0 ? await placeNamed(near0, ctx.places, city) : pinned && !input.area ? null : areas.find((a) => a.id === input.area) ?? areas[Math.floor(hash(seed) * Math.min(5, areas.length))];
  const centre: Point = around?.at ?? area ?? pinned ?? CITIES[city].center;

  const base: StopKind[] = around ? AROUND[around.stop] : [...vibe.stops];
  const kinds = [...new Set(dry ? base.map((k): StopKind => (around?.stop === k ? k : k === "drinks" || k === "dance" ? "sweet" : k)) : base)];
  const eventAt = around?.timeText ? minutesOf(around.timeText) : null;
  const skip = new Set<string>(around ? [around.ref.id] : []);
  let near = centre;
  const stops = chosen.length ? chosen.map((s) => {
    if (s.pin) near = s.pin;
    if (s.spot) return { kind: s.kind, label: s.label, timeText: s.timeText, ideas: [], typed: s.spot, pin: s.pin };
    const ideas = ideasFor(ctx, s.kind, near, { skip, seed: `${seed}:${s.kind}` });
    for (const x of ideas) skip.add(x.id);
    return { kind: s.kind, label: s.label, timeText: s.timeText, ideas };
  }) : kinds.map((kind, i) => {
    // With a show at 7:30, food is at 5:30: work back from the time that can't move.
    const at = eventAt !== null ? eventAt + (i - kinds.indexOf(around!.stop)) * 120 : start + i * 120;
    const timeText = clock(at);
    if (around && kind === around.stop) return { kind, timeText: eventAt === null && around.ref.kind === "event" ? "" : timeText, ideas: [around.ref], own: true };
    const ideas = ideasFor(ctx, kind, near, { skip, seed: `${seed}:${kind}` });
    for (const x of ideas) skip.add(x.id);
    // Keep each stop near the one before it, unless we're tied to one spot.
    const first = ctx.places.find((a) => a.id === ideas[0]?.id);
    if (!around && kind !== "activity" && first?.lat != null) near = { lat: (centre.lat + first.lat) / 2, lng: (centre.lng + first.lng!) / 2 };
    return { kind, timeText, ideas };
  });
  const mates = new Set((await listFriends(userId)).map((f) => f.username));
  const invite = (Array.isArray(input.invite) ? input.invite : []).filter((x): x is string => typeof x === "string" && mates.has(x.toLowerCase())).slice(0, 30);
  const title = typeof input.title === "string" && input.title.trim() ? input.title : around ? `${around.ref.title}`.slice(0, 120) : nameFor(dates);
  const each = readRange(input.budget);
  const plan = await createPlan(userId, { title, planDate: dates.length === 1 ? dates[0] : undefined, timeText: stops.find((s) => s.timeText)?.timeText ?? "", note: each ? `Budget: ${sayRange(each, "$").replace(/^Up/, "up")} each` : undefined, invite });
  await addNight(userId, plan.id, { area: area?.label, nights: dates, stops });
  return (await getPlan(plan.id, userId))!;
}

// ---------- ideas for asking someone out ----------

/** What the "Ask someone out" page offers: a search when they type, otherwise their saves and a few different kinds of ideas. */
export async function dateSpots(userId: string, q: string, browsing: CityId): Promise<{ saved: DateSpot[]; ideas: DateSpot[]; results: DateSpot[] }> {
  const today = cityToday();
  const ctx = await context(userId, browsing);
  const real = ctx.places.filter((a) => a.placeKind !== "trip" && !a.isDemo);
  const text = q.trim().slice(0, 60);
  if (text) {
    const evs = (await listEvents(userId, { city: browsing, from: today, to: addDays(today, MAX_DAYS), q: text, limit: 40 }).catch(() => [])).filter((e) => e.kind === "event" && !isSoldOut(e)).slice(0, 6)
      .map((e): DateSpot => {
        const oneDay = !e.endsOn || e.endsOn === e.startsOn;
        return { kind: "event", id: e.id, title: e.title, sub: [e.venue, e.timeText].filter(Boolean).join(" · "), media: eventMedia(e, ctx.places, ctx.previews), ...(oneDay ? { day: e.startsOn } : {}) };
      });
    return { saved: [], ideas: [], results: [...evs, ...searchActivities(real, text, 14).map((a) => placeIdea(a, null))] };
  }
  const saved = real.filter((a) => ctx.saved.has(a.id)).slice(0, 8).map((a) => placeIdea(a, null));
  const skip = new Set(saved.map((s) => s.id));
  const seed = `${userId}:${today}`;
  const near = CITIES[browsing].center;
  const [play, food, sweet] = (["activity", "food", "sweet"] as const).map((k) => ideasFor(ctx, k, near, { skip, seed, n: k === "activity" ? 4 : 2 }));
  // A place to eat dessert can also be a place to eat, so nothing shows twice.
  const ideas = [play[0], food[0], play[1], sweet[0], play[2], food[1], play[3], sweet[1]].filter((x): x is SpotIdea => !!x);
  return { saved, ideas: ideas.filter((x, i) => ideas.findIndex((y) => y.id === x.id) === i).map((x) => ({ ...x, near: undefined })), results: [] };
}

// ---------- ideas for a plan that already exists ----------

async function planContext(userId: string, planId: string) {
  const plan = await getPlan(planId, userId);
  if (!plan?.myStatus) throw new AppError(404, "Plan not found.");
  const ids = [plan.activityId, ...plan.night.stops.flatMap((s) => s.options.map((o) => o.refId))].filter((x): x is string => !!x);
  const city = ids.map(cityOfId).find((c): c is CityId => c !== "any");
  return { plan, city };
}

/** Where to look for a stop: beside the stop before it, or the next one, or the plan's own place. */
function besideStop(plan: GroupPlan, places: Activity[], stopId: string | undefined, city: CityId, area?: string): Point {
  const list = leads(plan.night);
  const i = stopId ? list.findIndex((x) => x.stop.id === stopId) : list.length;
  const around = [...list.slice(0, i).reverse(), ...list.slice(i + 1)].map((x) => x.option).find((o) => o?.lat != null);
  if (around) return { lat: around.lat!, lng: around.lng! };
  const own = places.find((a) => a.id === plan.activityId && a.lat != null);
  return own ? { lat: own.lat!, lng: own.lng! } : nightAreas(places, city).find((a) => a.label === area) ?? CITIES[city].center;
}

const areaOf = async (planId: string) => (await (await db()).query("select area from group_plans where id = $1", [planId]).catch(() => []))[0]?.area as string | undefined;

/** New suggestions for one stop, or a whole new stop with suggestions. */
export async function addStopWithIdeas(userId: string, planId: string, input: { kind?: unknown; timeText?: unknown }, browsing: CityId): Promise<void> {
  const { plan, city = browsing } = await planContext(userId, planId);
  const kind = (STOP_KINDS as readonly unknown[]).includes(input.kind) ? (input.kind as StopKind) : "other";
  const ctx = await context(userId, city, plan.planDate);
  // A plan that began as one place ("Bowling at Palasad") keeps that place as its first stop.
  if (!plan.night.stops.length && plan.activityId) {
    const a = ctx.places.find((x) => x.id === plan.activityId);
    if (a) {
      const own = stopKindsOf(a)[0] ?? (a.placeKind === "eatery" ? "food" : "activity");
      await addNight(userId, planId, { stops: [{ kind: own, timeText: minutesOf(plan.timeText) !== null ? plan.timeText : "", ideas: [{ kind: "place", id: a.id, title: a.title }], own: true }] });
    }
  }
  const now = (await getPlan(planId, userId))!;
  if (now.night.stops.length >= MAX_STOPS) throw new AppError(400, `${MAX_STOPS} stops is plenty for one night.`);
  const last = now.night.stops.map((s) => minutesOf(s.timeText)).filter((x): x is number => x !== null).sort((a, b) => b - a)[0];
  const timeText = typeof input.timeText === "string" && input.timeText ? input.timeText : clock(last !== undefined ? Math.min(last + 120, 26 * 60) : 19 * 60);
  const skip = new Set(now.night.stops.flatMap((s) => s.options.map((o) => o.refId ?? "")));
  await addStop(userId, planId, { kind, timeText }, ideasFor(ctx, kind, besideStop(now, ctx.places, undefined, city, await areaOf(planId)), { skip, seed: `${planId}:${Date.now()}` }));
}

export async function freshIdeas(userId: string, planId: string, stopId: unknown, browsing: CityId): Promise<void> {
  const { plan, city = browsing } = await planContext(userId, planId);
  const stop = plan.night.stops.find((s) => s.id === stopId);
  if (!stop) throw new AppError(404, "That stop isn't on the plan any more.");
  const ctx = await context(userId, city, plan.planDate);
  const skip = new Set(plan.night.stops.flatMap((s) => s.options.map((o) => o.refId ?? "")));
  await swapIdeas(userId, planId, stop.id, ideasFor(ctx, stop.kind, besideStop(plan, ctx.places, stop.id, city, await areaOf(planId)), { skip, seed: `${planId}:${Date.now()}` }));
}

/** Add or change a spot somebody typed in, with a pin when it's a public place we can find. */
export async function putSpot(userId: string, planId: string, input: { stopId?: unknown; optionId?: unknown } & TypedSpot, browsing: CityId): Promise<void> {
  const { city = browsing } = await planContext(userId, planId);
  const pin = await pinFor(input, city);
  if (input.optionId) await editOption(userId, planId, input.optionId, input, pin);
  else await addOption(userId, planId, { stopId: input.stopId, title: input.title, address: input.address, unit: input.unit, detail: input.detail, home: input.home }, pin);
}

/** What the "Add a spot" sheet shows: a search when they type, otherwise their saves and more ideas nearby. */
export async function spotPicker(userId: string, planId: string, stopId: string, q: string, browsing: CityId): Promise<{ saved: SpotIdea[]; ideas: SpotIdea[]; results: SpotIdea[] }> {
  const { plan, city = browsing } = await planContext(userId, planId);
  const stop = plan.night.stops.find((s) => s.id === stopId);
  if (!stop) throw new AppError(404, "That stop isn't on the plan any more.");
  const ctx = await context(userId, city, plan.planDate);
  const near = besideStop(plan, ctx.places, stop.id, city, await areaOf(planId));
  const skip = new Set(stop.options.map((o) => o.refId ?? ""));
  const text = q.trim().slice(0, 60);
  if (text) {
    const words = text.toLowerCase();
    const evs = ctx.events.filter((e) => !skip.has(e.id) && `${e.title} ${e.venue}`.toLowerCase().includes(words)).slice(0, 4)
      .map((e): SpotIdea => ({ kind: "event", id: e.id, title: e.title, sub: ["That night", e.venue, e.timeText].filter(Boolean).join(" · "), media: eventMedia(e, ctx.places, ctx.previews) }));
    const real = ctx.places.filter((a) => a.lat != null && a.placeKind !== "trip" && !skip.has(a.id));
    // "Thai" for dinner means a Thai kitchen, not the Muay Thai gym: places that suit the stop come first, nearest first.
    const fits = (a: Activity) => Number(stopKindsOf(a).includes(stop.kind) || (stop.kind === "food" && a.placeKind === "eatery"));
    const away = (a: Activity) => km(near, { lat: a.lat!, lng: a.lng! });
    const found = searchActivities(real, text, 60).sort((a, b) => fits(b) - fits(a) || away(a) - away(b)).slice(0, 14).map((a) => placeIdea(a, near));
    return { saved: [], ideas: [], results: [...evs, ...found] };
  }
  const saved = ctx.places.filter((a) => ctx.saved.has(a.id) && a.lat != null && a.placeKind !== "trip" && !skip.has(a.id))
    .sort((a, b) => Number(stopKindsOf(b).includes(stop.kind)) - Number(stopKindsOf(a).includes(stop.kind)))
    .slice(0, 8).map((a) => placeIdea(a, near));
  const taken = new Set([...skip, ...saved.map((s) => s.id)]);
  return { saved, ideas: ideasFor(ctx, stop.kind, near, { skip: taken, seed: `${planId}:${stop.id}`, n: 10 }), results: [] };
}

