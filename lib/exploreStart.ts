// What the search page shows before anyone types: kinds of places with how many there really are, the
// neighbourhoods, and a drawing of where everything is. The same for everyone in a city.
import type { CityId } from "./cities";
import { mapPlaces } from "./services";
import { cityAreas } from "./searchSpots";
import { kindsOf } from "./mapKinds";
import { filterPins, NO_PICKS, type Picks } from "./mapFilters";
import { toPin } from "./mapPins";
import { findHref } from "./spotKinds";
import type { Activity } from "./types";

/** Photos are Unsplash (Unsplash License), each looked at Dec 23, 2026. */
const KINDS: { label: string; photo: string; picks: Partial<Picks> }[] = [
  { label: "Cafés", photo: "1593443320739-77f74939d0da", picks: { section: "food", on: ["type.cafe"] } },
  { label: "Parks", photo: "1656942319405-a1f771f1f3c8", picks: { section: "active", on: ["type.park"] } },
  { label: "Thrift stores", photo: "1582719188393-bb71ca45dbb9", picks: { section: "style", on: ["type.thrift"] } },
  { label: "Live music", photo: "1415201364774-f6f0bb35f28f", picks: { section: "nightlife", on: ["type.live-music"] } },
  { label: "Skating & arenas", photo: "1765760046539-6326f7ec6eb2", picks: { section: "active", on: ["type.arena-and-rink"] } },
  { label: "Bookshops", photo: "1776090147372-d7019a1176ae", picks: { section: "community", on: ["type.bookshop"] } },
  { label: "Bars & pubs", photo: "1708706807844-1fd689c1d952", picks: { section: "food", on: ["type.bar-and-pub"] } },
  { label: "Record shops", photo: "1601148071764-8c3f50e9ab20", picks: { section: "community", on: ["type.record-shop"] } },
];

export interface ExploreStart { total: number; free: number; kinds: { label: string; photo: string; n: number; href: string }[]; areas: { title: string; href: string }[]; dots: string }
export const DOTS_W = 320, DOTS_H = 150;

/** Places as an SVG path of dots. Many share a spot at this size, so each is drawn once. */
function dotsOf(all: Activity[], center: { lat: number; lng: number }): string {
  const across = 0.24; // degrees of longitude shown, about 20 km
  const px = DOTS_W / across, squeeze = 1 / Math.cos((center.lat * Math.PI) / 180);
  const seen = new Set<string>();
  for (const a of all) {
    const x = Math.round((DOTS_W / 2 + (a.lng! - center.lng) * px) / 3) * 3, y = Math.round((DOTS_H / 2 - (a.lat! - center.lat) * px * squeeze) / 3) * 3;
    if (x > 0 && x < DOTS_W && y > 0 && y < DOTS_H) seen.add(`M${x} ${y}h0`);
  }
  return [...seen].join("");
}

const kept = new Map<CityId, { size: number; first?: Activity; start: ExploreStart }>();
export async function exploreStart(city: CityId, center: { lat: number; lng: number }): Promise<ExploreStart> {
  const all = await mapPlaces(city);
  const old = kept.get(city);
  if (old && old.size === all.length && old.first === all[0]) return old.start;
  const pins = all.map((a) => toPin(a, false, { kinds: kindsOf(a) }));
  const count = (p: Partial<Picks>) => filterPins(pins, { ...NO_PICKS, section: "all", ...p }, center).length;
  const start: ExploreStart = {
    total: all.length,
    free: count({ free: true }),
    kinds: KINDS.map((k) => ({ label: k.label, photo: k.photo, n: count(k.picks), href: findHref(k.picks) })).filter((k) => k.n > 0),
    areas: (await cityAreas(city)).slice(0, 8).map((a) => ({ title: a.title, href: findHref({}, a.id) })),
    dots: dotsOf(all, center),
  };
  kept.set(city, { size: all.length, first: all[0], start });
  return start;
}
