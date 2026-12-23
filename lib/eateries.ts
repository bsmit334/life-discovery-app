// Every place to eat and drink in London, Ontario that OpenStreetMap knows about
// (restaurants, cafés, bars and pubs, quick bites, bakeries, ice cream).
// Collected Dec 20, 2026 from OpenStreetMap (© OpenStreetMap contributors, ODbL) via Nominatim,
// then cleaned: duplicates and closed places removed, cuisines grouped, rough area assigned
// from the nearest neighbourhood centre. Websites and hours are shown only where OSM has them.
// Photos are illustrative Unsplash photos of the food (lib/eateryPhotos.ts), not of the restaurant.
import raw from "./data/eateries.json";
import { eateryPhoto } from "./eateryPhotos";
import { workingLink } from "./deadSites";
import { LOST_WEBSITES } from "./photoFilter";
import type { Activity } from "./types";

export interface Eatery {
  id: string; // eat_<n|w|r><osm id>
  name: string;
  kind: "Restaurant" | "Café" | "Bar & pub" | "Quick bite" | "Sweets & bakery";
  cuisine: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  website: string;
  hours: string;
  phone: string;
  chain: boolean;
  diet: string[];
  patio: boolean;
  takeaway: boolean;
  osm?: string; // "node/123" for OpenStreetMap listings ("" for Overture Maps ones)
  src?: string; // "overture:<id>" for Toronto listings from Overture Maps open data
}

/** Some places lost their web address, or a stranger took it over: no link for those. */
export const withoutLostSites = (list: Eatery[]): Eatery[] => list.map((e) => {
  const website = LOST_WEBSITES.has(e.id) ? "" : workingLink(e.website) ?? "";
  return website === (e.website ?? "") ? e : { ...e, website };
});

export const EATERIES = withoutLostSites(raw as Eatery[]);
export const EATERY_KINDS = ["Restaurant", "Café", "Bar & pub", "Quick bite", "Sweets & bakery"] as const;

const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
function summary(e: Eatery) {
  const what = e.kind === "Restaurant" ? "restaurant" : e.kind === "Café" ? "café" : e.kind === "Bar & pub" ? "bar" : e.kind === "Quick bite" ? "quick-bite spot" : "sweets and bakery stop";
  const style = e.cuisine && !["Restaurant", "Quick bite", "Coffee", "Drinks"].includes(e.cuisine) ? `${e.cuisine} ` : "";
  const who = e.chain ? "A chain location:" : "Local spot:";
  const lead = `${who} ${article(style || what)} ${style}${what} in ${e.area}.`;
  const extras = [e.patio && "Patio seating.", e.takeaway && "Takeout available.", e.diet.length > 0 && `Has ${e.diet.map((d) => d.replace("_", "-")).join(", ")} options.`].filter(Boolean);
  return [lead, ...extras].join(" ");
}

/** Google Maps search for the place, for menus, photos, reviews and current hours. */
export const mapsSearch = (e: { name: string; address?: string }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.name} ${e.address ?? "London ON"}`)}`;

/** Where a listing came from: its OpenStreetMap page, or Overture Maps (Toronto). */
export const sourceUrl = (e: { osm?: string; src?: string }) => (e.osm ? `https://www.openstreetmap.org/${e.osm}` : "https://docs.overturemaps.org/attribution/");

export function eateryActivities(list: Eatery[] = EATERIES): Activity[] {
  const createdAt = new Date().toISOString();
  return list.map((e) => {
    const cheap = e.kind === "Quick bite" || e.kind === "Café" || e.kind === "Sweets & bakery";
    return {
      id: e.id,
      title: e.name,
      summary: summary(e),
      category: "food",
      tags: ["eat-out", e.kind.toLowerCase(), e.cuisine.toLowerCase(), e.area.toLowerCase(), ...(e.chain ? ["chain"] : ["local"]), ...e.diet],
      costTier: cheap ? 1 : 2,
      costText: e.kind,
      timeText: e.hours ? `Hours: ${e.hours}` : "Check hours before you go",
      skillLevel: "any",
      energy: "low",
      social: "either",
      location: e.area,
      howToBegin: [
        e.website ? "Check the menu on their website" : "Look up the menu and reviews on Google Maps",
        "Bring a friend and order something you've never tried",
        "Post a photo or a short video of what you got",
      ],
      bookingUrl: e.website || undefined,
      media: { kind: "image", emoji: "🍽️", gradient: "linear-gradient(160deg,#ff9a62,#ff5e62)", ...eateryPhoto(e) },
      sourceUrl: sourceUrl(e),
      permission: "listing",
      status: "published",
      isDemo: false,
      quality: e.chain ? 0.4 : 0.65,
      createdAt,
      address: e.address,
      lat: e.lat,
      lng: e.lng,
      website: e.website || undefined,
      placeKind: "eatery",
    };
  });
}
