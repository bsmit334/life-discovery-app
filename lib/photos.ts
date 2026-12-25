// Photos are from Unsplash (free to use under the Unsplash License, https://unsplash.com/license)
// and load from images.unsplash.com, so an internet connection is needed to see them.
import type { Category } from "./types";

/** Quality 50 on phones with sharp screens looks the same as 70, and is a quarter to a third lighter. */
export function unsplash(id: string, w: number, ratio?: number) {
  const h = ratio ? `&h=${Math.round(w * ratio)}` : "";
  return `https://images.unsplash.com/photo-${id}?w=${w}${h}&q=50&auto=format&fit=crop`;
}

export const CATEGORY_PHOTOS: Record<Category, string> = {
  food: unsplash("1771360873707-f435ef9732ea", 400, 1),
  movement: unsplash("1564769662533-4f00a87b4056", 400, 1),
  creative: unsplash("1595351298020-038700609878", 400, 1),
  collecting: unsplash("1505691730847-e62da813ed0e", 400, 1),
  travel: unsplash("1501761095094-94d36f57edbb", 400, 1),
  learning: unsplash("1763896081109-ed6bf56ae955", 400, 1),
  community: unsplash("1775568109786-18598bf7b294", 400, 1),
  career: unsplash("1505373877841-8d25f7d46678", 400, 1),
  nightlife: unsplash("1415201364774-f6f0bb35f28f", 400, 1),
};

/** The photo a Life Board section wears until you choose your own, so "Career" looks like Career. */
export const SECTION_PHOTOS: Record<string, string> = {
  career: unsplash("1486406146926-c627a92ad1ab", 900, 1),
  food: unsplash("1569718212165-3a8278d5f624", 900, 1),
  travel: unsplash("1585208798174-6cedd86e019a", 900, 1),
  movement: unsplash("1591258370814-01609b341790", 900, 1),
  "side hustles": unsplash("1563986768494-4dee2763ff3f", 900, 1),
  style: unsplash("1567401893414-76b7b1e5a7a5", 900, 1),
  nightlife: unsplash("1566737236500-c8ac43014a67", 900, 1),
  music: unsplash("1505740420928-5e560c06d30e", 900, 1),
  "watch parties": unsplash("1517604931442-7e0c8ed2963c", 900, 1),
  creative: unsplash("1513364776144-60967b0f800f", 900, 1),
  learning: unsplash("1521587760476-6c12a4b040da", 900, 1),
  community: unsplash("1582213782179-e0d53f98f2ca", 900, 1),
  collecting: unsplash("1483412033650-1015ddeb83d1", 900, 1),
};
/** By its key, or by a word in its name ("Career goals", "Gym 2027"). */
export function sectionPhoto(key: string, name: string): string | null {
  const words = name.toLowerCase().split(/[^a-z]+/);
  const also: Record<string, string> = { gym: "movement", fitness: "movement", workout: "movement", job: "career", work: "career", trip: "travel", trips: "travel", hustle: "side hustles", business: "side hustles", outfits: "style", books: "learning", art: "creative", friends: "community" };
  return SECTION_PHOTOS[key] ?? words.map((w) => SECTION_PHOTOS[also[w] ?? w]).find(Boolean) ?? null;
}
