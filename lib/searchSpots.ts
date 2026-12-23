// Finding the "where" in a search: neighbourhoods, big landmarks people measure from, then any place on Lively.
import type { CityId } from "./cities";
import { CITIES } from "./cities";
import { areasOf } from "./mapKinds";
import { matchScore, searchTerms, withoutCity } from "./search";
import { getActivity, mapPlaces } from "./services";
import { splitWhere, picksFor, findHref, ME, type Spot } from "./spotKinds";
import type { Activity } from "./types";

/** Landmarks that have no listing of their own, with the other names people use. Checked on OpenStreetMap, Dec 23, 2026. */
const LANDMARKS: Record<CityId, [id: string, title: string, also: string[], lat: number, lng: number][]> = {
  london: [
    ["western-university", "Western University", ["western", "uwo", "campus"], 43.0054, -81.2748],
    ["fanshawe-college", "Fanshawe College", ["fanshawe"], 43.0137, -81.2013],
    ["masonville-place", "Masonville Place", ["masonville mall", "cf masonville"], 43.0258, -81.2785],
    ["white-oaks-mall", "White Oaks Mall", [], 42.9313, -81.2248],
    ["victoria-park", "Victoria Park", ["vic park"], 42.9888, -81.2485],
    ["university-hospital", "University Hospital", [], 43.013, -81.275],
    ["victoria-hospital", "Victoria Hospital", [], 42.9605, -81.2265],
  ],
  toronto: [
    ["union-station", "Union Station", ["union"], 43.6447, -79.3801],
    ["cn-tower", "CN Tower", [], 43.6426, -79.3871],
    ["eaton-centre", "Eaton Centre", [], 43.6548, -79.3804],
    ["u-of-t", "University of Toronto", ["u of t", "uoft", "utsg"], 43.6618, -79.3952],
    ["tmu", "Toronto Metropolitan University", ["tmu", "ryerson"], 43.6585, -79.3785],
    ["york-university", "York University", ["york u"], 43.7742, -79.5047],
    ["yonge-and-bloor", "Yonge and Bloor", ["bloor and yonge", "bloor yonge"], 43.6708, -79.3857],
    ["high-park", "High Park", [], 43.6463, -79.4638],
    ["harbourfront", "Harbourfront", ["harbourfront centre", "waterfront"], 43.6385, -79.3819],
    ["distillery-district", "Distillery District", ["distillery"], 43.6503, -79.3592],
    ["scarborough-town-centre", "Scarborough Town Centre", ["stc"], 43.7761, -79.2584],
    ["yorkdale", "Yorkdale", ["yorkdale mall"], 43.7256, -79.4523],
    ["trinity-bellwoods", "Trinity Bellwoods Park", ["bellwoods"], 43.6476, -79.4139],
    ["scotiabank-arena", "Scotiabank Arena", [], 43.6434, -79.3791],
  ],
};

const kept = new Map<CityId, { size: number; first?: Activity; areas: (Spot & { n: number })[] }>();
/** Every neighbourhood with the middle of its places, busiest first. */
export async function cityAreas(city: CityId): Promise<(Spot & { n: number })[]> {
  const all = await mapPlaces(city);
  const old = kept.get(city);
  if (old && old.size === all.length && old.first === all[0]) return old.areas;
  const sums = new Map<string, { lat: number; lng: number; n: number }>();
  const of = areasOf(all);
  for (const a of all) {
    const name = of.get(a.id);
    if (!name) continue;
    const s = sums.get(name) ?? { lat: 0, lng: 0, n: 0 };
    sums.set(name, { lat: s.lat + a.lat!, lng: s.lng + a.lng!, n: s.n + 1 });
  }
  const areas = [...sums].map(([title, s]) => ({ id: `area:${title}`, title, sub: "Neighbourhood", lat: s.lat / s.n, lng: s.lng / s.n, n: s.n })).sort((x, y) => y.n - x.n || x.title.localeCompare(y.title));
  kept.set(city, { size: all.length, first: all[0], areas });
  return areas;
}

const landmarks = (city: CityId): (Spot & { also: string[] })[] => [
  { id: "spot:downtown", title: `Downtown ${CITIES[city].name}`, sub: "City centre", also: ["downtown", "city centre", "dt"], ...CITIES[city].center },
  ...LANDMARKS[city].map(([id, title, also, lat, lng]) => ({ id: `spot:${id}`, title, sub: "Landmark", also, lat, lng })),
];
const placeSpot = (a: Activity): Spot => ({ id: a.id, title: a.title, sub: a.address ?? a.location ?? CITIES[a.id.startsWith("tor_") ? "toronto" : "london"].name, lat: a.lat!, lng: a.lng! });

/** Spots that match some words, best first. `strict` leaves listings out, and wants the start of the name. */
export async function findSpots(words: string, city: CityId, opts: { strict?: boolean; limit?: number } = {}): Promise<Spot[]> {
  const terms = withoutCity(searchTerms(words), CITIES[city].name);
  if (!terms.length) return [];
  const score = (title: string, also?: string[]) => matchScore(terms, { title, also });
  const found: { spot: Spot; score: number }[] = [];
  const add = (spot: Spot, s: number, lead: number) => { if (s >= (opts.strict ? 85 : 50)) found.push({ spot, score: s + lead }); };
  for (const { also, ...spot } of landmarks(city)) add(spot, score(spot.title, also), 10);
  for (const { n: _n, ...spot } of await cityAreas(city)) add(spot, score(spot.title), 8);
  if (!opts.strict) for (const a of await mapPlaces(city)) { const s = score(a.title); if (s >= 60) found.push({ spot: placeSpot(a), score: s + Math.min(2, a.quality / 5) }); }
  const seen = new Set<string>();
  return found.sort((x, y) => y.score - x.score || x.spot.title.length - y.spot.title.length)
    .filter((f) => !seen.has(f.spot.title) && !!seen.add(f.spot.title)).slice(0, opts.limit ?? 6).map((f) => f.spot);
}

/** The spot behind an id from an address. */
export async function spotById(id: string, city: CityId): Promise<Spot | null> {
  if (!id || id === ME) return null;
  if (id.startsWith("area:")) { const a = (await cityAreas(city)).find((x) => x.id === id); return a ? { id: a.id, title: a.title, sub: a.sub, lat: a.lat, lng: a.lng } : null; }
  if (id.startsWith("spot:")) { const s = landmarks(city).find((x) => x.id === id); return s ? { id: s.id, title: s.title, sub: s.sub, lat: s.lat, lng: s.lng } : null; }
  const a = await getActivity(id);
  return a?.lat != null && a.lng != null ? placeSpot(a) : null;
}

/** "coffee near Wortley" as the list that answers it, or null when it isn't that kind of search or we don't know the place. */
export async function whereSearch(q: string, city: CityId): Promise<{ what: string; title: string; href: string } | null> {
  const split = splitWhere(q);
  if (!split) return null;
  const picks = picksFor(split.what);
  if (split.where === ME) return { what: split.what, title: "you", href: findHref(picks, ME) };
  const [spot] = await findSpots(split.where, city, { strict: split.strict, limit: 1 });
  return spot ? { what: split.what, title: spot.title, href: findHref(picks, spot.id) } : null;
}
