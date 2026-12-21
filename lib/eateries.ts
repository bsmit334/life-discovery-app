// Every place to eat and drink in London, Ontario that OpenStreetMap knows about
// (restaurants, cafés, bars and pubs, quick bites, bakeries, ice cream).
// Collected Dec 20, 2026 from OpenStreetMap (© OpenStreetMap contributors, ODbL) via Nominatim,
// then cleaned: duplicates and closed places removed, cuisines grouped, rough area assigned
// from the nearest neighbourhood centre. Websites and hours are shown only where OSM has them.
// Photos are illustrative Unsplash photos of the cuisine, not of the restaurant.
import raw from "./data/eateries.json";
import { unsplash } from "./photos";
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

export const EATERIES = raw as Eatery[];
export const EATERY_KINDS = ["Restaurant", "Café", "Bar & pub", "Quick bite", "Sweets & bakery"] as const;

const CUISINE_PHOTO: Record<string, string> = {
  Coffee: "1495474472287-4d71bcdd2085",
  Pizza: "1513104890138-7c749659a591",
  Burgers: "1568901346375-23c9450c58cd",
  "Sandwiches & subs": "1528735602780-2552fd46c7af",
  "Chicken & wings": "1626082927389-6cd097cdc6ec",
  Chinese: "1563245372-f21724e3856d",
  "Japanese & sushi": "1579871494447-9811cf80d66c",
  Korean: "1590301157890-4810ed352733",
  Vietnamese: "1582878826629-29b7ad1cdc43",
  Thai: "1559314809-0d155014e29e",
  Asian: "1569718212165-3a8278d5f624",
  Indian: "1585937421612-70a008356fbe",
  "Middle Eastern": "1529006557810-274b9b2fc783",
  "Mediterranean & Greek": "1540189549336-e6e99c3679fe",
  "Mexican & Latin": "1565299585323-38d6b0865b47",
  "Caribbean & African": "1517248135467-4c7edcad34c4",
  Italian: "1621996346565-e3dbc646d9a9",
  "Breakfast & brunch": "1533089860892-a7c6f0a88666",
  "Bubble tea": "1558857563-b371033873b8",
  "Ice cream": "1501443762994-82bd5dace89a",
  "Desserts & donuts": "1551024601-bec78aea704b",
  Bakery: "1509440159596-0249088772ff",
  "Fresh & healthy": "1540189549336-e6e99c3679fe",
  Seafood: "1514933651103-005eec06c04b",
  "Steak & BBQ": "1568901346375-23c9450c58cd",
  "Pub food": "1514933651103-005eec06c04b",
  Drinks: "1470337458703-46ad1756a187",
  "Canadian & American": "1517248135467-4c7edcad34c4",
  Restaurant: "1517248135467-4c7edcad34c4",
  "Quick bite": "1528735602780-2552fd46c7af",
};
export const cuisinePhoto = (c: string) => CUISINE_PHOTO[c] ?? CUISINE_PHOTO.Restaurant;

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
    const photo = cuisinePhoto(e.cuisine);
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
      media: { kind: "image", emoji: "🍽️", gradient: "linear-gradient(160deg,#ff9a62,#ff5e62)", url: unsplash(photo, 600, 1.15), large: unsplash(photo, 1100) },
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
