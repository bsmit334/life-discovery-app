// Photos are from Unsplash (free to use under the Unsplash License, https://unsplash.com/license)
// and load from images.unsplash.com, so an internet connection is needed to see them.
import type { Category } from "./types";

export function unsplash(id: string, w: number, ratio?: number) {
  const h = ratio ? `&h=${Math.round(w * ratio)}` : "";
  return `https://images.unsplash.com/photo-${id}?w=${w}${h}&q=70&auto=format&fit=crop`;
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
