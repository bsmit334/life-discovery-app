import { bottomLevel, topLevel } from "./ownRange";
import { readiness } from "./quickstart";
import { hasRealPhoto } from "./recommend";
import type { Activity, Preferences } from "./types";

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** Food, gyms and map-only places are a different handful in the feed every day, so they can't be a pick for the week. */
const changesDaily = (a: Activity) => a.placeKind === "eatery" || a.placeKind === "gym" || /^(tor_)?(osm|spot)_/.test(a.id);

/**
 * "Your first of the week": the same one from Monday to Sunday, so there's time to plan it. It never looks at the
 * feed's order, which moves every day and with every tap. Saving it brings up the next one.
 */
export function weeklyPick<T extends { activity: Activity }>(feed: T[], prefs: Pick<Preferences, "userId" | "interests" | "budget">, monday: string): T | undefined {
  const month = Number(monday.slice(5, 7)) - 1;
  const ok = feed.filter(({ activity: a }) => !changesDaily(a) && a.category !== "career" && hasRealPhoto(a.media) && readiness(a, month) > 0);
  const into = ok.filter((r) => prefs.interests.includes(r.activity.category));
  const pool = into.length ? into : ok;
  const affordable = pool.filter((r) => r.activity.costTier <= topLevel(prefs.budget) && r.activity.costTier >= bottomLevel(prefs.budget));
  const from = affordable.length ? affordable : pool;
  const order = (r: T) => hash(prefs.userId + monday + r.activity.id);
  return from.reduce<T | undefined>((best, r) => (!best || order(r) < order(best) ? r : best), undefined);
}
