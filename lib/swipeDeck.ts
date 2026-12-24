// Builds stacks of cards for swiping (/swipe) out of the normal feed and What's on.
// Only things with a real photo, that are in season and haven't been swiped lately.
import { cityOfId, type CityId } from "./cities";
import { isSoldOut, listEvents, toCityEvent, type CityEvent } from "./cityEvents";
import { addDays, cityToday } from "./dates";
import { db } from "./db";
import { eventPhoto } from "./eventPhoto";
import { officialVideos } from "./homeFeed";
import { localizeActivity } from "./localize";
import { smallPhoto } from "./photoSize";
import { inSeason, readiness } from "./quickstart";
import { hasRealPhoto, NO_REASON, type Recommendation } from "./recommend";
import { allPublished, getFeed, getPreferences, getPublishedActivities } from "./services";
import { friendPicks } from "./sharing";
import { MIXES, STACK_SIZE, type CardKind, type Mix, type SwipeCard } from "./swipeKinds";
import { rankEvents } from "./taste";
import type { Activity } from "./types";

const EVENT_DAYS = 21;
const CARD_PHOTO = 900;

/** Which kind of card a listing makes, or null for things nobody would swipe on (certificates, businesses, careers). */
export function kindOfActivity(a: Pick<Activity, "id" | "category" | "placeKind" | "tags">): CardKind | null {
  if (/^gd_(cert|biz|hustle|workout)-/.test(a.id) || a.category === "career" || a.tags.includes("big-trip")) return null;
  if (a.placeKind === "eatery" || /^gd_recipe-/.test(a.id) || (a.category === "food" && !!a.placeKind)) return "food";
  if (/^gd_skill-/.test(a.id)) return "skill";
  if (a.placeKind && a.placeKind !== "idea") return "place";
  return a.category === "learning" ? "skill" : "hobby";
}

const DAY = new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const day = (d: string) => DAY.format(new Date(`${d}T12:00:00Z`));
export const eventDays = (e: Pick<CityEvent, "startsOn" | "endsOn">, today = cityToday()) =>
  !e.endsOn || e.endsOn === e.startsOn ? (e.startsOn === today ? "Today" : day(e.startsOn)) : e.startsOn <= today ? `Until ${day(e.endsOn)}` : `${day(e.startsOn)} to ${day(e.endsOn)}`;

export function activityCard(a: Activity, why?: string, month = new Date().getMonth()): SwipeCard | null {
  const photo = a.media.site?.image ?? a.media.large ?? a.media.url;
  if (!photo || !hasRealPhoto(a.media)) return null;
  const where = a.address ?? a.location;
  return {
    key: `activity:${a.id}`, kind: kindOfActivity(a) ?? "hobby", title: a.title, photo: smallPhoto(photo, CARD_PHOTO), credit: a.media.site ? { label: a.media.site.label, url: a.media.site.url } : undefined,
    line: [a.costText, a.timeText].filter(Boolean).join(" · "), about: a.summary,
    facts: [["Cost", a.costText], ["Time", a.timeText], ["Where", where]].filter((x): x is [string, string] => !!x[1]).map(([label, value]) => ({ label, value })),
    steps: a.howToBegin.slice(0, 5), why, href: `/activity/${a.id}`, category: a.category, tags: a.tags, soon: readiness(a, month) > 0,
  };
}

export function eventCard(e: CityEvent, places: Activity[], used?: Set<string>, today = cityToday()): SwipeCard {
  const p = eventPhoto(e, places, used);
  const when = eventDays(e, today);
  return {
    key: `event:${e.id}`, kind: "event", title: e.title, photo: smallPhoto(p.src, CARD_PHOTO), credit: p.credit,
    line: [when, e.venue, e.priceText].filter(Boolean).join(" · "), about: e.summary,
    facts: [["When", [when, e.timeText].filter(Boolean).join(", ")], ["Where", [e.venue, e.address].filter(Boolean).join(", ")], ["Cost", e.priceText]].filter((x) => x[1]).map(([label, value]) => ({ label, value })),
    steps: [], href: `/events/${e.id}`, category: e.category, tags: e.tags, startsOn: e.startsOn, endsOn: e.endsOn, soon: true,
  };
}

/** Put the official video on the cards of events that have one. A card is fine without it. */
async function withVideos(cards: SwipeCard[], city: CityId) {
  if (!cards.some((c) => c.kind === "event")) return;
  const videos = await officialVideos(city).catch(() => []);
  for (const { about, yt, by, what, title } of videos) {
    const c = about.kind === "event" && cards.find((x) => x.key === `event:${about.id}`);
    if (c) c.video = { yt, by, what, title };
  }
}

const photoKey = (c: SwipeCard) => c.photo.split("?")[0];

/**
 * Pick a stack: follow the mix's order of kinds, best first within each, never the same photo twice. When a
 * kind runs out, the best card left takes its place. Pure, so it's easy to test.
 */
export function pickStack(pool: SwipeCard[], mix: Mix, size = STACK_SIZE): SwipeCard[] {
  const order = MIXES.find((m) => m.id === mix)!.kinds;
  const ok = new Set<CardKind>(order);
  const out: SwipeCard[] = [];
  const photos = new Set<string>();
  const cats = new Map<string, number>();
  const take = (want: (c: SwipeCard) => boolean) => {
    const left = pool.filter((c) => ok.has(c.kind) && want(c) && !out.includes(c) && !photos.has(photoKey(c)));
    // Best first, but a third card from one area waits while there's something else among the next few.
    const c = left.slice(0, 8).find((x) => (cats.get(x.category) ?? 0) < 2) ?? left[0];
    if (!c) return false;
    out.push(c);
    photos.add(photoKey(c));
    cats.set(c.category, (cats.get(c.category) ?? 0) + 1);
    return true;
  };
  for (let n = 0; out.length < size; n++) {
    if (!take((c) => c.kind === order[n % order.length]) && !take(() => true)) break;
  }
  return out;
}

/** Everything that could be on a card for this person today, best first. A page that already has their feed can pass it in. */
export async function cardPool(userId: string, city: CityId, mix: Mix, seen: Set<string>, ready?: Recommendation[]): Promise<SwipeCard[]> {
  const today = cityToday();
  const month = Number(today.slice(5, 7)) - 1;
  const wantsEvents = mix === "all" || mix === "events";
  const [feed, places, events, prefs, friends] = await Promise.all([
    mix === "events" ? [] : ready ?? getFeed(userId, city), allPublished(city),
    wantsEvents ? listEvents(userId, { city, from: today, to: addDays(today, EVENT_DAYS), limit: 200 }).catch(() => []) : [], getPreferences(userId), wantsEvents ? friendPicks(userId) : { events: new Set<string>() },
  ]);
  const cards: SwipeCard[] = [];
  for (const r of feed) {
    if (seen.has(`activity:${r.activity.id}`) || !kindOfActivity(r.activity) || !inSeason(r.activity, month)) continue;
    const c = activityCard(localizeActivity(r.activity, city), r.reasons.find((x) => x !== NO_REASON), month);
    if (c) cards.push(c);
  }
  // Events: what they're into first, then soonest. One card per name, so a weekly night doesn't fill the stack.
  const names = new Set<string>(), used = new Set<string>();
  const open = events.filter((e) => e.kind !== "promotion" && !e.partnerPaid && !e.myRsvp && !isSoldOut(e) && !seen.has(`event:${e.id}`));
  for (const { event: e, why } of rankEvents(open, prefs, { today, friends: friends.events })) {
    const name = e.title.toLowerCase();
    if (names.has(name) || eventPhoto(e, places).generic) continue;
    names.add(name);
    cards.push({ ...eventCard(e, places, used, today), why });
  }
  await withVideos(cards, city);
  return cards;
}

/** Turn saved keys back into cards, in the same order. Anything taken down since is left out. */
export async function cardsByKey(keys: string[]): Promise<Map<string, SwipeCard>> {
  const ids = (kind: string) => keys.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
  const eventIds = ids("event");
  const [acts, events] = await Promise.all([
    getPublishedActivities(ids("activity")),
    eventIds.length ? db().then((d) => d.query("select * from city_events where id = any($1::text[]) and status = 'published'", [eventIds])).then((r) => r.map(toCityEvent)) : [],
  ]);
  const own = (id: string): CityId => { const c = cityOfId(id); return c === "any" ? "london" : c; };
  const places = events.length ? await allPublished(own(events[0].id)) : [];
  const out = new Map<string, SwipeCard>();
  const used = new Set<string>();
  for (const k of keys) {
    const a = k.startsWith("activity:") ? acts.get(k.slice(9)) : undefined;
    const e = k.startsWith("event:") ? events.find((x) => x.id === k.slice(6)) : undefined;
    const c = a ? activityCard(a) : e ? eventCard(e, places, used) : null;
    if (c) out.set(k, c);
  }
  if (events.length) await withVideos([...out.values()], own(events[0].id));
  return out;
}
