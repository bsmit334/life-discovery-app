// Cities the app covers. London, Ontario was the pilot; Toronto is the second city.
// Which city a listing belongs to comes from its id, so no database column is needed:
//  - Toronto content always has an id starting "tor_" (places, eateries, gyms, trips, ideas).
//  - London content uses the older prefixes (ldn_, eat_, gym_, mst_, osm_, idea_, fest_) and the
//    London-only guides (local teams, outdoor guides that name London spots).
//  - Everything else (recipes, workouts, career and big-trip guides, demo ideas) suits any city.
// The city someone is browsing is kept in a cookie (no account change), and defaults to London.

export type CityId = "london" | "toronto";

export interface City {
  id: CityId;
  name: string; // "London"
  full: string; // "London, ON"
  center: { lat: number; lng: number }; // downtown
  centerLabel: string; // what "downtown" means here
  zoom: number;
  /** Rough box around the city, for "is this place in the city?" checks. [west, south, east, north] */
  bbox: [number, number, number, number];
  cityHall: { label: string; url: string };
}

export const CITIES: Record<CityId, City> = {
  london: {
    id: "london", name: "London", full: "London, ON", center: { lat: 42.9832, lng: -81.2497 }, centerLabel: "downtown London", zoom: 13,
    bbox: [-81.42, 42.88, -81.10, 43.08], cityHall: { label: "london.ca", url: "https://london.ca" },
  },
  toronto: {
    id: "toronto", name: "Toronto", full: "Toronto, ON", center: { lat: 43.6487, lng: -79.3817 }, centerLabel: "downtown Toronto", zoom: 13,
    bbox: [-79.64, 43.58, -79.11, 43.86], cityHall: { label: "toronto.ca", url: "https://www.toronto.ca" },
  },
};
export const CITY_IDS = Object.keys(CITIES) as CityId[];
export const DEFAULT_CITY: CityId = "london";
export const CITY_COOKIE = "lively_city";

export const isCityId = (v: unknown): v is CityId => typeof v === "string" && v in CITIES;
export const cityOrDefault = (v: unknown): CityId => (isCityId(v) ? v : DEFAULT_CITY);

/** Prefix on every Toronto id. */
export const TORONTO_PREFIX = "tor_";

// London-only content that doesn't carry a London prefix.
const LONDON_PREFIXES = ["ldn_", "mbr_", "eat_", "gym_", "mst_", "osm_", "idea_", "fest_", "gd_team-", "gd_outdoor-", "cls_", "sty_", "hob_", "spot_", "lg_"];
// Demo ideas written around London spots (Thames Valley Trail, Fanshawe, Port Stanley, "Toronto by train").
const LONDON_IDS = ["act_007", "act_011", "act_023", "act_026", "gd_hobby-photo-walk", "gd_style-oev-thrift-crawl", "gd_trip-toronto-weekend"];

/** Which city a listing belongs to, or "any" if it suits every city. */
export function cityOfId(id: string): CityId | "any" {
  if (id.startsWith(TORONTO_PREFIX)) return "toronto";
  if (LONDON_PREFIXES.some((p) => id.startsWith(p)) || LONDON_IDS.includes(id)) return "london";
  return "any";
}

export const inCity = (id: string, city: CityId) => {
  const c = cityOfId(id);
  return c === "any" || c === city;
};

/** SQL condition (on column `col`) that keeps only listings for this city. No parameters needed. */
export function citySql(city: CityId, col = "id"): string {
  const esc = (p: string) => `${col} like '${p.replace(/_/g, "\\_")}%'`;
  const london = [...LONDON_PREFIXES.map(esc), `${col} in (${LONDON_IDS.map((i) => `'${i}'`).join(",")})`].join(" or ");
  if (city === "toronto") return `(${esc(TORONTO_PREFIX)} or not (${london}))`;
  return `(not ${esc(TORONTO_PREFIX)})`;
}

const CITY_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }); // slow to make, so made once
/** Today's date (YYYY-MM-DD) in the city. Both cities are on Eastern time. */
export function todayIn(_city: CityId, d = new Date()): string {
  return CITY_DAY.format(d);
}

/** SQL condition for What's on events: Toronto event ids also start with "tor_"; nothing is shared. */
export function eventCitySql(city: CityId, col = "e.id"): string {
  return city === "toronto" ? `${col} like 'tor\\_%'` : `${col} not like 'tor\\_%'`;
}
