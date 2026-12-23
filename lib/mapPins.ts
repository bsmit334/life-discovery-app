// Pins for the map. A city has up to 10,000 places, so the page itself never carries them: the browser asks
// for this small list once (kept by the hosting network for a couple of minutes, since it's the same for
// everyone), and the rest of a place's details when someone taps it.
import { smallPhoto } from "./photoSize";
import type { Activity, Category } from "./types";

export interface MapPin {
  id: string; title: string; category: Category; placeKind?: string; address?: string; lat: number; lng: number; photo?: string;
  /** A clothing or thrift shop, for the Style filter. */
  fashion?: boolean;
  /** What it is, for filters and search: slugs with spaces between (lib/mapKinds.ts). */
  kinds?: string;
  area?: string;
  /** Has a website. */
  site?: boolean;
  /** Filled in when someone taps the pin. */
  more?: MapPinDetails;
}
export interface MapPinDetails { summary: string; costText: string; timeText: string; website?: string; photoBy?: string }
type Place = Pick<Activity, "id" | "title" | "summary" | "category" | "tags" | "costText" | "timeText" | "media" | "address" | "lat" | "lng" | "website" | "placeKind">;

export const pinDetails = (a: Place): MapPinDetails => ({ summary: a.summary, costText: a.costText, timeText: a.timeText, website: a.website, photoBy: a.media.site?.label });
/** Only a real photo of the place. A stock photo or a picture of a map says nothing on a pin. */
const pinPhoto = ({ site, url, mapTile }: Activity["media"]) => (site ? smallPhoto(site.image, 260) : mapTile ? undefined : url || undefined);
export const toPin = (a: Place, more = false, facts: Pick<MapPin, "kinds" | "area"> = {}): MapPin => ({
  id: a.id, title: a.title, category: a.category, placeKind: a.placeKind, address: a.address, lat: a.lat!, lng: a.lng!,
  photo: pinPhoto(a.media), fashion: a.tags.includes("fashion") || undefined, site: !!a.website || undefined, ...facts, ...(more ? { more: pinDetails(a) } : {}),
});

/** Words that repeat on thousands of pins (kinds, stock photos) are sent once and pointed at by number. */
export interface PackedPins { words: string[]; rows: [id: string, title: string, address: string, lat: number, lng: number, category: number, kind: number, photo: number, fashion: 0 | 1, kinds: number, area: number, site: 0 | 1][] }

export function packPins(pins: MapPin[]): PackedPins {
  const words: string[] = [""];
  const at = new Map([["", 0]]);
  const n = (w = "") => { let i = at.get(w); if (i === undefined) { i = words.push(w) - 1; at.set(w, i); } return i; };
  const near = (x: number) => Math.round(x * 1e5) / 1e5; // about a metre
  return { rows: pins.map((p) => [p.id, p.title, p.address ?? "", near(p.lat), near(p.lng), n(p.category), n(p.placeKind), n(p.photo), p.fashion ? 1 : 0, n(p.kinds), n(p.area), p.site ? 1 : 0]), words };
}

export function unpackPins({ words, rows }: PackedPins): MapPin[] {
  return rows.map(([id, title, address, lat, lng, c, k, ph, f, kinds, area, site]) => ({
    id, title, address: address || undefined, lat, lng, category: words[c] as Category, placeKind: words[k] || undefined, photo: words[ph] || undefined, fashion: !!f || undefined,
    kinds: words[kinds] || undefined, area: words[area] || undefined, site: !!site || undefined,
  }));
}
