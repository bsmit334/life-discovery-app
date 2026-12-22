// What the map's filters and search know about each place: its kinds ("yoga-studio", "italian", "vegan")
// and its area. Server only, because it reads the extra kinds file through lib/nearby.ts.
import { isMainstreamEatery } from "./chains";
import { extraKinds, slugOf } from "./nearby";
import type { Activity } from "./types";

const EATERY_TYPES = new Set(["restaurant", "cafe", "bar-and-pub", "quick-bite", "sweets-and-bakery"]);
/** Tags that say how a listing got here, or that everything has, not what it is. */
const NOT_KINDS = /^(eat-out|local|chain|free|toronto|map-listing|osm-listing|master-list|verified|unverified|gym-and-sport|classes|fashion|style|shopping|beginner|any|check-.*|small-admission|per-.*|pay-as-you-go|tickets-.*)$/;
/** Free to walk into, even where map data has no price. */
const FREE_KINDS = ["park", "library", "dog-park", "hiking-trail", "nature-reserve", "skatepark", "disc-golf", "food-bank"];

type Place = Pick<Activity, "id" | "title" | "category" | "tags" | "costText" | "costTier" | "timeText" | "placeKind" | "location" | "lat" | "lng">;

/** The neighbourhood a listing's own data names. Only these listings keep one in `location`. */
function namedArea(a: Place): string | undefined {
  return /^(eat_|tor_eat_|tor_osm_)/.test(a.id) && a.location && a.location !== "Toronto" && !/\d|,/.test(a.location) ? a.location : undefined;
}

export function kindsOf(a: Place, area = namedArea(a)): string {
  const s = new Set<string>();
  const type = slugOf(a.costText);
  const areaSlug = area && slugOf(area);
  for (const t of a.tags) {
    const k = slugOf(t);
    // "restaurant" is also what a takeout counter's cuisine says when nobody recorded one.
    if (NOT_KINDS.test(k) || k === areaSlug || (a.placeKind === "eatery" && EATERY_TYPES.has(k))) continue;
    s.add(k);
  }
  // The price line holds the type on listings from map data ("Yoga studio"), and a price on hand-written ones.
  if (a.placeKind !== "trip" && !NOT_KINDS.test(type) && !/free|\d|\$|fare|fee|ticket|admission|cost|donation/i.test(a.costText)) s.add(type);
  if (a.placeKind === "trip") s.add(slugOf(a.timeText));
  for (const k of extraKinds(a)) s.add(slugOf(k));
  if ((a.costTier === 0 && !/under/i.test(a.costText)) || FREE_KINDS.some((k) => s.has(k))) s.add("is-free");
  if (isMainstreamEatery(a)) s.add("is-chain");
  return [...s].sort().join(" ");
}

const AREA_KM = 1.5;
const nearest = new Map<string, string>();
/**
 * Each place's area. Places without one of their own take the area of the closest place that has one,
 * up to 1.5 km away, so picking an area doesn't drop the parks and studios in it.
 */
export function areasOf(all: Place[]): Map<string, string> {
  const known = all.flatMap((a) => { const area = namedArea(a); return area ? [{ area, lat: a.lat!, lng: a.lng! }] : []; });
  const out = new Map<string, string>();
  for (const a of all) {
    const own = namedArea(a);
    if (own) { out.set(a.id, own); continue; }
    const key = `${a.id}:${a.lat}:${a.lng}`;
    let area = nearest.get(key);
    if (area === undefined) {
      let best = (AREA_KM / 111) ** 2;
      const squeeze = Math.cos((a.lat! * Math.PI) / 180);
      area = "";
      for (const k of known) {
        const d = (k.lat - a.lat!) ** 2 + ((k.lng - a.lng!) * squeeze) ** 2;
        if (d < best) { best = d; area = k.area; }
      }
      nearest.set(key, area);
    }
    if (area) out.set(a.id, area);
  }
  return out;
}
