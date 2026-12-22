// A photo for a dated event card. Uses, in order: the event's own image, the photo of the
// Lively place it's linked to (its own website photo), the venue's own website photo (when a Lively place matches the
// venue), a stock photo matched to words in the title (lights, concert, comedy...), the linked
// place's stock photo, and
// finally a general photo for its category, so the row never shows an empty box.
// Stock photos are Unsplash (free under the Unsplash License) and were checked by eye.
import type { CityEvent } from "./cityEvents";
import { CATEGORY_PHOTOS, unsplash } from "./photos";

const BY_WORD: [RegExp, string[]][] = [
  [/christmas carol|nutcracker/i, ["1503095396549-807759245b35", "1585699324551-f6c309eedeca"]],
  [/light|holiday|christmas|xmas|santa|winter ?fest|tree lighting|carol|window walk/i, ["1512474932049-78ac69ede12c", "1543589077-47d81606c1bf", "1479722842840-c0a823bd0cd6", "1513297887119-d46091b24bfa", "1545622783-b3e021430fee", "1457269449834-928af64c684d"]],
  [/comed|stand-?up|improv|open mic|roast/i, ["1507676184212-d03ab07a01bf"]],
  [/theat|musical|play\b|dance\b|ballet|nutcracker|opera|panto|drama|cabaret/i, ["1503095396549-807759245b35", "1585699324551-f6c309eedeca", "1489599849927-2ee91cede3ba"]],
  [/concert|symphony|orchestra|band|live music|\bdj\b|choir|jazz|rock|tour\b|music|nightlife|club night/i, ["1514525253161-7a46d19cd819", "1501281668745-f7f57925c3b4"]],
  [/hockey|skat|rink|knights|curling/i, ["1515703407324-5f753afd8be8"]],
  [/market|bazaar|craft fair|vendor|makers/i, ["1488459716781-31db52582fe9"]],
  [/new year|nye|countdown|party|festival|celebrat|gala/i, ["1513151233558-d860c5398176"]],
  [/trivia|board game|game night|bingo|games/i, ["1606167668584-78701c57f13d"]],
  [/talk|lecture|panel|conference|networking|summit|meetup/i, ["1531058020387-3be344556be6"]],
];
import type { Activity } from "./types";

type Ev = Pick<CityEvent, "imageUrl" | "activityId" | "venue" | "category" | "title"> & Partial<Pick<CityEvent, "imageCredit" | "url" | "tags">>;
/** `credit` is set when the photo came from a real website: show "Photo: site" linked back. */
export interface EventPhoto { src: string; generic: boolean; credit?: { label: string; url: string } }

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|london|ontario|on)\b/g, " ").replace(/\s+/g, " ").trim();
const photoOf = (a: Activity) => a.media.site?.image ?? a.media.url;

export function eventPhoto(e: Ev, activities: Activity[], used: Set<string> = new Set()): EventPhoto {
  const r = pick(e, activities, used);
  used.add(r.src);
  return r;
}

/** `used` holds photos already shown in the same row, so similar events get different stock photos. */
function pick(e: Ev, activities: Activity[], used: Set<string>): EventPhoto {
  if (e.imageUrl) return { src: e.imageUrl, generic: false, credit: e.imageCredit && e.url ? { label: e.imageCredit, url: e.url } : undefined };
  const linked = e.activityId ? activities.find((a) => a.id === e.activityId) : undefined;
  if (linked?.media.site?.image) return { src: linked.media.site.image, generic: false, credit: { label: linked.media.site.label, url: linked.media.site.url } };
  const venue = norm(e.venue || "");
  if (venue.length >= 4) {
    // Only the venue's own website photo: a stock photo of a park or hall says little about the event.
    const place = activities.find((a) => {
      if (!a.address || a.isDemo || !a.media.site?.image) return false;
      const t = norm(a.title);
      return t.length >= 4 && (venue === t || venue.startsWith(`${t} `) || t.startsWith(`${venue} `) || venue.includes(` ${t} `) || venue.endsWith(` ${t}`));
    });
    if (place) return { src: place.media.site!.image, generic: false, credit: { label: place.media.site!.label, url: place.media.site!.url } };
  }
  // The title first ("holiday lights"), then the listing's type ("music", "theatre").
  const word = BY_WORD.find(([re]) => re.test(e.title)) ?? BY_WORD.find(([re]) => re.test((e.tags ?? []).join(" ")));
  if (word) {
    const options = word[1].map((id) => unsplash(id, 600, 1.33));
    return { src: options.find((u) => !used.has(u)) ?? options[0], generic: false };
  }
  if (linked && photoOf(linked)) return { src: photoOf(linked)!, generic: false };
  return { src: CATEGORY_PHOTOS[e.category], generic: true };
}
