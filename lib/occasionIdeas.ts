// What to do for a big day or a get-together: real events, offers and places that suit it and what people said
// they like, and turning the ones they pick into a plan. lib/occasions.ts has the days and the words.
import { CITIES, cityOfId, type CityId } from "./cities";
import { db } from "./db";
import { AppError } from "./errors";
import { getEvent, isSoldOut, listEvents, type CityEventView } from "./cityEvents";
import { createPlan } from "./friends";
import { km } from "./geo";
import { addDays, cityToday } from "./going";
import { stopKindsOf, context, ideasFor, placeIdea, type IdeaContext } from "./nightOut";
import { clock, minutesOf, startOf, type SpotIdea, type StopKind } from "./nightKinds";
import { nextDate, occasionById, OCCASIONS, spanOf, stopsFor, type Details, type Occasion } from "./occasions";
import { readRange, sayRange, topLevel } from "./ownRange";
import { addNight, eventMedia, type Ref } from "./planStops";
import { unsplash } from "./photos";
import { searchActivities, searchTerms } from "./search";
import { findSpots } from "./searchSpots";
import { allPublished } from "./services";
import { GAMES } from "./watch";
import { RECIPES } from "./guides/recipes";
import hoursRaw from "./data/holiday-hours.json";
import type { Activity } from "./types";

type Point = { lat: number; lng: number };
/** An idea on the page. `stop` is where it goes in a plan. */
export interface Idea extends SpotIdea { stop: StopKind; /** Why it's here, in a few words. */ why?: string; day?: string; endsOn?: string; price?: string; url?: string }
export interface Section { id: string; title: string; ideas: Idea[] }
export interface Offer { id: string; title: string; detail: string; where: string; href: string; until?: string }
export interface OccasionIdeas {
  /** The day, once there is one: the holiday, or the day they picked. */
  date?: string;
  events: Idea[];
  offers: Offer[];
  sections: Section[];
  game?: { id: string; title: string; time: string; on: string };
  recipes: { id: string; title: string; photo: string }[];
  /** Whose opening hours are shown, when we have them for that day. */
  hours?: { source: string; url: string };
  /** What "near" was understood as, or null when we couldn't find it. */
  near?: string | null;
}

const PER_SECTION = 8;
const MAX_EVENTS = 12;
/** An event that runs longer than this isn't special to the day. */
const LONG_RUN = 21;
const ADULTS = /\b19\s?\+|\b18\s?\+|nightlife|burlesque|pub crawl|bar crawl|\bdrag\b/i;
const NOT_FOR_KIDS = new Set(["bar & pub", "brewery", "taproom", "nightclub", "club-small-venue", "dancing", "comedy", "comedy-club", "stand-up", "improv", "bar-games", "axe-throwing", "billiards", "karaoke", "live-music"]);
const ACTIVE = new Set(["bowling", "climbing", "climbing-gym", "bouldering", "trampoline", "trampoline-park", "skating", "axe-throwing", "golf-simulators"]);

const hoursOn = (city: CityId, date?: string) => hoursRaw.find((h) => h.city === city && h.date === date);

/** The words somebody used, and what they match. "For my mom's birthday, she loves sushi" gives sushi. */
function tastes(places: Activity[], likes: string[]): Map<string, string> {
  const by = new Map<string, string>();
  for (const like of likes) for (const a of searchActivities(places, like, 400)) if (!by.has(a.id)) by.set(a.id, like);
  return by;
}
/** Which of their likes an event is about. */
function likedBy(e: CityEventView, likes: string[]): string | undefined {
  if (!likes.length) return undefined;
  // searchTerms reads eight words at a time.
  const words = `${e.title} ${e.venue} ${e.summary} ${e.tags.join(" ")}`.split(/[^\p{L}\p{N}']+/u);
  const text = ` ${Array.from({ length: Math.ceil(words.length / 4) }, (_, i) => searchTerms(words.slice(i * 4, i * 4 + 4).join(" ")).join(" ")).join(" ")} `;
  return likes.find((l) => searchTerms(l).every((t) => text.includes(` ${t}`)));
}

/** Events for the day: ones named after it first, then what else is on. Never another holiday's. */
function eventsFor(o: Occasion, all: CityEventView[], span: [string, string], d: Details): { e: CityEventView; why?: string }[] {
  const [from, to] = span;
  const others = OCCASIONS.filter((x) => x !== o && x.events);
  return all.flatMap((e) => {
    const end = e.endsOn ?? e.startsOn;
    const named = !!o.events?.test(e.title);
    if (e.kind !== "event" || isSoldOut(e)) return [];
    if (!named && (e.startsOn > to || end < from || others.some((x) => x.events!.test(e.title)))) return [];
    if (!named && (Date.parse(end) - Date.parse(e.startsOn)) / 864e5 > LONG_RUN) return [];
    if (d.kids && (e.category === "nightlife" || ADULTS.test(`${e.title} ${e.summary} ${e.priceText}`))) return [];
    if (d.dry && /\b(bar|beer|wine|pub|cocktail)\b/i.test(e.title)) return [];
    const like = likedBy(e, d.likes);
    // On the day of the big game, a museum show isn't what anyone came for.
    if (!named && !like && o.id === "super-bowl") return [];
    return [{ e, why: like ? `Because you said ${like}` : undefined, score: (named ? 4 : 0) + (like ? 3 : 0) + (e.startsOn >= from && e.startsOn <= to ? 1 : 0) + Math.min(e.going, 5) * 0.1 + (e.category === "learning" || e.category === "career" ? -2 : 0) }];
  }).sort((a, b) => b.score - a.score || a.e.startsOn.localeCompare(b.e.startsOn)).slice(0, MAX_EVENTS);
}

/** Deals businesses put on their own listings, and promotions posted in What's on. We never fill this in ourselves. */
async function offersFor(city: CityId, places: Activity[], promos: CityEventView[], from: string, to: string, o: Occasion): Promise<Offer[]> {
  const out: Offer[] = promos.filter((e) => e.kind === "promotion" && ((e.startsOn <= to && (e.endsOn ?? e.startsOn) >= from) || o.events?.test(e.title)))
    .map((e) => ({ id: e.id, title: e.title, detail: e.timeText, where: e.venue, href: `/events/${e.id}`, until: e.endsOn }));
  const by = new Map(places.map((a) => [a.id, a]));
  const rows = await (await db()).query("select id, activity_id, title, detail, ends_on::text as until from business_deals where status = 'published' and (ends_on is null or ends_on >= $1::date) order by ends_on nulls last limit 60", [from]).catch(() => []);
  for (const r of rows) {
    const a = by.get(r.activity_id);
    if (a && cityOfId(a.id) === city) out.push({ id: r.id, title: r.title, detail: r.detail, where: a.title, href: `/activity/${a.id}`, until: r.until ?? undefined });
  }
  return out.slice(0, 8);
}

/** Everything the page for one occasion shows. */
export async function occasionIdeas(viewerId: string, o: Occasion, d: Details, city: CityId): Promise<OccasionIdeas> {
  const today = cityToday();
  const holiday = nextDate(o, today);
  const date = holiday ?? (d.date && d.date >= today ? d.date : undefined);
  const span: [string, string] = holiday ? spanOf(o, holiday) : date ? [date, date] : [today, addDays(today, 7)];
  if (span[0] < today) span[0] = today;
  const [ctx0, wide, spots] = await Promise.all([
    context(viewerId, city, date),
    listEvents(viewerId, { city, from: holiday ? [today, addDays(holiday, -14)].sort()[1] : span[0], to: holiday ? addDays(holiday, 14) : span[1], limit: 500 }).catch(() => [] as CityEventView[]),
    d.near ? findSpots(d.near, city, { limit: 1 }) : Promise.resolve([]),
  ]);
  const ctx: IdeaContext = { ...ctx0, events: [] };
  const centre: Point = spots[0] ?? CITIES[city].center;
  const liked = tastes(ctx.places, d.likes);
  const open = hoursOn(city, date);
  const hours = (open?.hours ?? {}) as Record<string, string>;
  const top = d.budget ? topLevel(d.budget as never) : 3;
  const boost = (a: Activity) =>
    (liked.has(a.id) ? 1.6 : 0) + (hours[a.id] ? 0.5 : 0) - (a.costTier > top ? 1.2 : 0)
    + (d.mood === "special" && a.costTier >= 2 ? 0.25 : 0) + (d.mood === "active" && a.tags.some((t) => ACTIVE.has(t)) ? 0.4 : 0);
  const only = d.kids ? (a: Activity) => !a.tags.some((t) => NOT_FOR_KIDS.has(t)) : undefined;
  const seed = `${viewerId}:${today}:${o.id}`;

  const skip = new Set<string>();
  const dress = (x: SpotIdea, stop: StopKind): Idea => ({
    ...x, stop, near: d.near && spots[0] ? x.near : undefined,
    why: liked.has(x.id) ? `Because you said ${liked.get(x.id)}` : hours[x.id] ? `Open ${hours[x.id]} that day` : undefined,
  });
  const sections: Section[] = [];
  for (const kind of stopsFor(o, d)) {
    const ideas = ideasFor(ctx, kind, centre, { skip, seed: `${seed}:${kind}`, n: PER_SECTION, boost, only, noEvents: true });
    for (const x of ideas) skip.add(x.id);
    if (ideas.length) sections.push({ id: kind, title: o.id === "super-bowl" && kind === "drinks" ? "Bars to try" : SECTION_NAMES[kind], ideas: ideas.map((x) => dress(x, kind)) });
  }

  const events = eventsFor(o, wide, span, d);
  // Something they like that none of the usual stops cover: pottery, plants, records.
  const met = new Set([...skip].map((id) => liked.get(id)));
  for (const like of d.likes) {
    if (met.has(like)) continue;
    const found = searchActivities(ctx.places, like, 60).filter((a) => a.lat != null && a.placeKind !== "trip" && !a.isDemo && !skip.has(a.id) && (!only || only(a)))
      .sort((a, b) => km(centre, a as Point) - km(centre, b as Point)).slice(0, 4);
    if (!found.length) continue;
    for (const a of found) skip.add(a.id);
    sections.unshift({ id: `like-${searchTerms(like).join("-")}`, title: `For ${like}`, ideas: found.map((a) => dress(placeIdea(a, centre), stopKindsOf(a)[0] ?? "activity")) });
  }
  // What they asked for goes first.
  sections.sort((a, b) => Number(b.ideas.some((i) => liked.has(i.id))) - Number(a.ideas.some((i) => liked.has(i.id))));

  const game = o.id === "super-bowl" ? GAMES.find((g) => g.date === holiday && /super bowl/i.test(g.title)) : undefined;
  return {
    date, sections,
    events: events.map(({ e, why }): Idea => ({
      kind: "event", id: e.id, title: e.title, sub: [e.venue, e.timeText].filter(Boolean).join(" · "), media: eventMedia(e, ctx.places, ctx.previews),
      stop: "activity", why, day: e.startsOn, endsOn: e.endsOn, price: e.priceText || undefined,
    })),
    offers: await offersFor(city, ctx.places, wide, span[0], span[1], o),
    game: game && { id: game.id, title: game.title, time: clockOf(game.time), on: game.on ?? "" },
    recipes: (o.cook ?? []).flatMap((id) => RECIPES.filter((r) => r.id === `gd_recipe-${id}`)).map((r) => ({ id: r.id, title: r.title, photo: unsplash(r.photos[0], 480, 0.75) })),
    hours: open && sections.some((s) => s.ideas.some((i) => hours[i.id])) ? { source: open.source, url: open.url } : undefined,
    near: d.near ? spots[0]?.title ?? null : undefined,
  };
}
const SECTION_NAMES: Record<StopKind, string> = { food: "Places to eat", activity: "Things to do", drinks: "Drinks", dance: "Late night", sweet: "Something sweet", other: "More ideas" };
const clockOf = (t?: string) => { const [h, m] = (t ?? "").split(":").map(Number); return Number.isFinite(h) ? clock(h * 60 + m) : ""; };

// ---------- making it a plan ----------

export interface PlanInput { occasion?: unknown; date?: unknown; title?: unknown; time?: unknown; budget?: unknown; picks?: unknown }
const MAX_PICKS = 12;
const MAX_AHEAD = 370;
const ORDER: StopKind[] = ["food", "activity", "drinks", "dance", "sweet", "other"];

/**
 * The picks become a plan people can vote on, one stop for each kind. What the person typed about someone's
 * tastes stays out of it: the birthday person can open the plan too.
 */
export async function planOccasion(userId: string, input: PlanInput): Promise<{ id: string }> {
  const o = occasionById(input.occasion);
  if (!o) throw new AppError(400, "Pick what you're planning first.");
  const today = cityToday();
  const date = nextDate(o, today) && !input.date ? nextDate(o, today)! : String(input.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new AppError(400, "Pick a day first.");
  if (date < today || date > addDays(today, MAX_AHEAD)) throw new AppError(400, "Pick a day in the next year.");
  const asked = (Array.isArray(input.picks) ? input.picks : []).filter((p): p is { kind: string; id: string; stop: string } => !!p && typeof p.id === "string" && (p.kind === "place" || p.kind === "event"));
  if (asked.length > MAX_PICKS) throw new AppError(400, `Pick up to ${MAX_PICKS} places and events.`);

  const by = new Map<StopKind, { ref: Ref; at?: string }[]>();
  const add = (kind: StopKind, ref: Ref, at?: string) => { const list = by.get(kind) ?? []; if (!list.some((x) => x.ref.id === ref.id)) by.set(kind, [...list, { ref, at }]); };
  for (const p of asked) {
    if (p.kind === "event") {
      const e = await getEvent(p.id, userId);
      if (!e || e.status !== "published") throw new AppError(404, "One of those events isn't listed any more. Take it off and try again.");
      if (date < e.startsOn || date > (e.endsOn ?? e.startsOn)) throw new AppError(400, `${e.title} isn't on that day. Change the day or take it off.`);
      add("activity", { kind: "event", id: e.id, title: e.title }, startOf(e.timeText, e.title));
    } else {
      const c = cityOfId(p.id);
      const a = (await allPublished(c === "any" ? undefined : c)).find((x) => x.id === p.id);
      if (!a) throw new AppError(404, "One of those places isn't listed any more. Take it off and try again.");
      const kinds = stopKindsOf(a);
      add(ORDER.includes(p.stop as StopKind) && kinds.includes(p.stop as StopKind) ? (p.stop as StopKind) : kinds[0] ?? "activity", { kind: "place", id: a.id, title: a.title });
    }
  }
  // An event can't move, so the other stops go around it, two hours apart. Dinner goes before an evening show, lunch after a morning one.
  const show = by.get("activity")?.find((x) => x.at)?.at;
  const fixed = show ? minutesOf(show) : null;
  let kinds = ORDER.filter((k) => by.has(k));
  if (fixed !== null && fixed < 16 * 60) kinds = ["activity", ...kinds.filter((k) => k !== "activity")];
  const own = typeof input.time === "string" ? minutesOf(input.time) : null;
  const start = fixed !== null ? fixed - kinds.indexOf("activity") * 120 : own ?? 18 * 60;
  const stops = kinds.map((kind, i) => ({ kind, timeText: clock(start + i * 120), ideas: by.get(kind)!.map((x) => x.ref) }));

  const each = readRange(input.budget);
  const title = (typeof input.title === "string" && input.title.trim()) || o.name;
  const plan = await createPlan(userId, { title, planDate: date, timeText: stops[0]?.timeText ?? (own !== null ? clock(own) : ""), note: each ? `Budget: ${sayRange(each, "$").replace(/^Up/, "up")} each` : undefined });
  if (stops.length) await addNight(userId, plan.id, { stops });
  return { id: plan.id };
}
