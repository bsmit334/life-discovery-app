// The restaurants, cafés, bars and bakeries on /food, in the order they're shown.
import { cityToday } from "./dates";
import type { EatCard } from "@/components/FoodGuide";
import { everydayRank, isMainstreamEatery } from "./chains";
import type { CityId } from "./cities";
import { workingLink } from "./deadSites";
import { EATERIES } from "./eateries";
import { siteLabel, sitePhotoMap } from "./sitephoto";
import { TORONTO_EATERIES } from "./toronto";

/** Sent with the page. The rest (Toronto has about 5,000) come right after it: app/api/food/places. */
export const FIRST_PLACES = 60;

const h = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
const kept = new Map<CityId, { day: string; photos: Map<string, string>; places: EatCard[] }>();

export async function foodPlaces(city: CityId): Promise<EatCard[]> {
  const day = cityToday(), photos = await sitePhotoMap();
  const last = kept.get(city);
  if (last && last.day === day && last.photos === photos) return last.places;
  const list = city === "toronto" ? TORONTO_EATERIES : EATERIES;
  const places: EatCard[] = list.filter((e) => !isMainstreamEatery(e)).map((e) => {
    const website = workingLink(e.website) ?? "";
    return {
      id: e.id, name: e.name, kind: e.kind, cuisine: e.cuisine, area: e.area, address: e.address, lat: e.lat, lng: e.lng,
      website, hours: e.hours, chain: e.chain, diet: e.diet, patio: e.patio,
      ...(website && photos.has(e.id) ? { sitePhoto: photos.get(e.id), siteLabel: siteLabel(website) } : {}),
    };
  });
  // Chains are left out (Brenden: show new places, not ones people already know). Unusual
  // cuisines come first, in a different order each day so the top of the list isn't always "A".
  // Places with a real photo lead, because a wall of name tiles is hard to browse.
  places.sort((a, b) => Number(!a.sitePhoto) - Number(!b.sitePhoto) || everydayRank(a.cuisine) - everydayRank(b.cuisine) || h(day + a.id) - h(day + b.id));
  kept.set(city, { day, photos, places });
  return places;
}
