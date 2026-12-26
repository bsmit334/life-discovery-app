// The quick start: a few interests in, a filled board out, ready to turn into a first plan.
// Picks come from the normal feed (same scoring), then get balanced so a new board has something
// from each interest, one surprise, good photos, and enough things you could really do this week.
import { insertBoard } from "./repo";
import { db, newId } from "./db";
import { AppError } from "./errors";
import { BOARD_LOOKS, type BoardLookId } from "./boardTheme";
import { getBoardStyle, saveBoardStyle } from "./boardStyle";
import { getActivity, getFeed, listBoard, savePreferences } from "./services";
import { toCard, type CardActivity } from "./recommend";
import { DEFAULT_CITY, type CityId } from "./cities";
import { inSeason } from "./season";
import { listPhotos } from "./boardPhotos";
import { tripMeta, type Season } from "./trips";
import type { Activity, BoardItem, Category, Preferences } from "./types";
import { cleanBudget, topLevel } from "./ownRange";
import { cleanAgeRange } from "./ageRange";

export const STARTER_SIZE = 6;
/** Extra picks sent along, so swapping one out is instant. */
const SPARES = 18;
/** Word tiles look good among photos, but a board of only words looks unfinished. */
const MAX_WORDS = 2;
/** At least this many of the first board can be done on a normal evening or weekend. */
const MIN_DOABLE = 3;

export interface StarterPick {
  activity: CardActivity;
  /** You could do it this week, so it can be the first plan. */
  doable: boolean;
  /** Short enough to start this evening: not a day trip, or something named for another day. */
  tonight: boolean;
}
export interface Starter { board: StarterPick[]; spares: StarterPick[] }

export { inSeason };

const seasonOf = (month: number): Season => (month >= 2 && month <= 4 ? "spring" : month >= 5 && month <= 7 ? "summer" : month >= 8 && month <= 10 ? "fall" : "winter");
/** Runs on its own dates (a festival, a team's home games), so any day we suggested could be wrong. */
const ownDates = (a: Pick<Activity, "id" | "tags">) => /^(fest_|gd_team-)/.test(a.id) || a.tags.includes("game-day");
/** Could be started this evening. */
export const forTonight = (a: Pick<Activity, "title" | "timeText" | "tags">) =>
  !a.tags.includes("day-trip") && !/full day|half day|weekend|morning|afternoon|overnight|\bh (?:rest|slow)|(?:sun|mon|tues|wednes|thurs|fri|satur)day\b/i.test(`${a.timeText} ${a.title}`);

const PLACES = new Set(["venue", "court", "park", "club", "eatery", "gym", "shop", "studio"]);
/**
 * How ready something is to be a first plan.
 * 2 = a real place, a class or a recipe: pick a night and go. 1 = needs a bit more (a day trip, a general idea).
 * 0 = a longer goal (a certificate, a side hustle, a week away) or out of season: fine to save, not a first plan.
 */
export function readiness(a: Pick<Activity, "id" | "placeKind" | "timeText" | "tags"> & Partial<Pick<Activity, "title">>, month: number): 0 | 1 | 2 {
  if (/^gd_(cert|skill|biz|hustle|workout|trip)-/.test(a.id) || a.tags.includes("big-trip")) return 0;
  if (!inSeason(a, month)) return 0;
  // Day trips keep their seasons in lib/trips.ts: no baseball or beach towns in December.
  const trip = tripMeta(a.id);
  if (trip && !trip.seasons.includes(seasonOf(month))) return 0;
  // Nobody has checked when it's on.
  if (a.id.startsWith("fest_") && /unknown|recurring|tba|historically/i.test(a.timeText)) return 0;
  if (/\b(weeks?|months?|30 days|10 days|several evenings|ongoing)\b/i.test(a.timeText) && !PLACES.has(a.placeKind ?? "")) return 0;
  if (/^gd_(recipe|class|team|hobby)-/.test(a.id)) return 2;
  if (a.placeKind && PLACES.has(a.placeKind)) return 2;
  return 1;
}

const photoKey = (a: Activity) => (a.media.site?.image ?? a.media.url ?? "").split("?")[0];
/** 2 = a real photo, 1 = no photo (the board makes it a word tile), 0 = a map tile, which looks broken on a board. */
const look = (a: Activity) => (a.media.mapTile && !a.media.site ? 0 : photoKey(a) ? 2 : 1);
/** What kind of thing it is, so a board isn't three recipes. */
const kindOf = (a: Activity) => a.id.match(/^gd_([a-z]+)-/)?.[1] ?? a.placeKind ?? "idea";

/** Pick a starter board from feed-ordered activities. Pure, so it's easy to test. */
export function pickStarter(feed: Activity[], interests: Category[], budget: Preferences["budget"], month: number, firstId?: string): Starter {
  const max = topLevel(budget);
  const ready = new Map(feed.map((a) => [a.id, readiness(a, month)]));
  const affordable = (a: Activity) => a.costTier <= max;
  // Best first: affordable, with a photo, doable soon, a real listing over a sample one. Feed order breaks ties.
  const rank = (a: Activity) => (affordable(a) ? 100 : 0) + look(a) * 10 + ready.get(a.id)! * 4 + (a.isDemo ? 0 : 2);
  const pool = feed.filter((a) => look(a) > 0).map((a, n) => ({ a, n, r: rank(a) })).sort((x, y) => y.r - x.r || x.n - y.n).map((x) => x.a);

  const chosen: Activity[] = [];
  const ids = new Set<string>();
  const photos = new Set<string>();
  const usable = (a: Activity) => !ids.has(a.id) && !(photoKey(a) && photos.has(photoKey(a)));
  const add = (a: Activity) => { chosen.push(a); ids.add(a.id); if (photoKey(a)) photos.add(photoKey(a)); };
  /** Best left in some areas, choosing a kind of thing the board doesn't have yet when there is one. */
  const best = (ok: (a: Activity) => boolean) => {
    const kinds = new Map<string, number>();
    for (const c of chosen) kinds.set(kindOf(c), (kinds.get(kindOf(c)) ?? 0) + 1);
    const wordsFull = chosen.filter((c) => look(c) !== 2).length >= MAX_WORDS;
    const left = pool.filter((a) => usable(a) && ok(a) && !(wordsFull && look(a) !== 2));
    const good = left.filter((a) => affordable(a) && look(a) === 2);
    const from = good.length ? good : left;
    const fewest = Math.min(...from.map((a) => kinds.get(kindOf(a)) ?? 0));
    return from.find((a) => (kinds.get(kindOf(a)) ?? 0) === fewest);
  };

  // They came from a page about this one: it goes first.
  const first = firstId ? feed.find((a) => a.id === firstId) : undefined;
  if (first) add(first);

  const areas: Category[] = interests.length ? interests : ["food", "movement", "creative", "community", "nightlife", "travel"];
  const main = STARTER_SIZE - (interests.length && interests.length < 9 ? 1 : 0);
  for (let turn = 0, misses = 0; chosen.length < main && misses < areas.length; turn++) {
    const area = areas[turn % areas.length];
    const pick = best((a) => a.category === area);
    if (pick) { add(pick); misses = 0; } else misses++;
  }
  // Their areas ran out of photos (common for bars and venues): the nearest thing is a place to go out to.
  if (interests.includes("nightlife")) for (const near of ["bar & pub", "live-music", "night-out"]) {
    if (chosen.length >= main) break;
    const pick = best((a) => a.tags.includes(near) && ready.get(a.id)! > 0);
    if (pick) add(pick);
  }
  // One surprise from outside what they picked, always something they could really do.
  const surprise = best((a) => !areas.includes(a.category) && ready.get(a.id) === 2);
  if (surprise && chosen.length < STARTER_SIZE) add(surprise);
  for (let a = best(() => true); a && chosen.length < STARTER_SIZE; a = best(() => true)) add(a);

  // Career and learning picks are mostly long goals. Make sure there are still a few easy first plans.
  const doable = (a: Activity) => ready.get(a.id)! > 0 && !ownDates(a);
  for (let k = chosen.length - 1; k > 0 && chosen.filter(doable).length < MIN_DOABLE; k--) {
    if (doable(chosen[k]) || chosen[k].id === first?.id) continue;
    // Keep at least one from each area they asked for.
    if (chosen.filter((a) => a.category === chosen[k].category).length < 2) continue;
    const next = best((a) => ready.get(a.id) === 2 && doable(a));
    if (!next) break;
    ids.delete(chosen[k].id);
    ids.add(next.id);
    if (photoKey(next)) photos.add(photoKey(next));
    chosen[k] = next;
  }

  // Spares: a few per area they picked, then anything good.
  const spares: Activity[] = [];
  const spare = (a: Activity) => { spares.push(a); ids.add(a.id); if (photoKey(a)) photos.add(photoKey(a)); };
  const per = Math.max(2, Math.floor(SPARES / (areas.length + 1)));
  for (const area of areas) for (const a of pool.filter((x) => x.category === area)) {
    if (spares.filter((x) => x.category === area).length >= per || spares.length >= SPARES) break;
    if (usable(a)) spare(a);
  }
  for (const a of pool) { if (spares.length >= SPARES) break; if (usable(a) && ready.get(a.id) === 2) spare(a); }

  const out = (a: Activity): StarterPick => ({ activity: toCard({ activity: a, score: 0, slot: "familiar", reasons: [] }).activity, doable: doable(a), tonight: forTonight(a) });
  return { board: chosen.map(out), spares: spares.map(out) };
}

/** Keeps the interests and budget, then suggests a board. Nothing is saved to the board yet. */
export async function starterFor(userId: string, input: { interests?: unknown; budget?: unknown; first?: unknown; ageRange?: unknown }, city: CityId = DEFAULT_CITY): Promise<Starter> {
  const prefs = await savePreferences(userId, {
    interests: Array.isArray(input.interests) ? (input.interests as Category[]) : [],
    ...(cleanBudget(input.budget) ? { budget: cleanBudget(input.budget)! } : {}),
    ...("ageRange" in input ? { ageRange: cleanAgeRange(input.ageRange) } : {}),
  });
  const feed = (await getFeed(userId, city)).map((r) => r.activity);
  return pickStarter(feed, prefs.interests, prefs.budget, new Date().getMonth(), typeof input.first === "string" ? input.first : undefined);
}

/**
 * "Keep this board": saves the picks in the look they chose and finishes set-up.
 * Safe to send twice (a double tap or a retry): anything already on the board is left as it is.
 */
export async function startBoard(userId: string, input: { ids?: unknown; look?: unknown }): Promise<BoardItem[]> {
  const ids = [...new Set((Array.isArray(input.ids) ? input.ids : []).filter((x): x is string => typeof x === "string"))].slice(0, 12);
  // A board can also be made of nothing but your own photos or your own ideas.
  if (!ids.length && !(await listPhotos(userId, null)).photos.length && !(await listBoard(userId)).length) throw new AppError(400, "Add a photo or keep at least one idea for your board.");
  // The same titles they saw in the preview (listings are tidied when read, not in the database).
  const rows = (await Promise.all(ids.map((id) => getActivity(id)))).filter((a) => a?.status === "published") as Activity[];
  await (await db()).transaction(async (tx) => {
    // One at a time per person, so two quick taps can't both add the same picks.
    await tx.query("select 1 from users where id = $1 for update", [userId]);
    const have = new Set((await tx.query("select activity_id from board_items where user_id = $1", [userId])).map((r) => r.activity_id));
    const base = Date.now();
    for (const [n, id] of ids.entries()) {
      const a = rows.find((r) => r.id === id);
      if (!a || have.has(id)) continue;
      // Newest shows first on the board, so step the time back to keep the order they saw.
      const at = new Date(base - n * 1000).toISOString();
      await insertBoard(tx, {
        id: newId("brd"), userId, activityId: a.id, title: a.title, state: "curious", theme: a.category, notes: "",
        links: a.bookingUrl ? [a.bookingUrl] : [], isPrivate: true, createdAt: at, updatedAt: at,
      });
    }
  });
  const items = await listBoard(userId);
  if (ids.length && !items.length) throw new AppError(404, "Those ideas aren't available any more. Try again.");
  if (typeof input.look === "string" && Object.prototype.hasOwnProperty.call(BOARD_LOOKS, input.look)) {
    const { theme, layout, font } = BOARD_LOOKS[input.look as BoardLookId];
    const cur = (await getBoardStyle(userId)).style;
    // Fix the order too, so planning one doesn't shuffle the board they just approved.
    const order = ids.map((id) => items.find((i) => i.activityId === id)?.id).filter((x): x is string => !!x);
    await saveBoardStyle(userId, { theme, layout, font, order: [...order, ...cur.order.filter((x) => !order.includes(x))] });
  }
  await savePreferences(userId, { onboarded: true });
  return items;
}
