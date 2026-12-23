// "Coffee near Wortley Village": the words, and the address of the page that answers them. Safe in the browser.
// The place part is looked up in lib/searchSpots.ts. "Near me" never leaves the browser.
import { NO_PICKS, picksFromParams, picksToParams, type Picks } from "./mapFilters";

/** Somewhere to measure from. `id` is "area:Old East Village", "spot:western-university" or a listing's id. */
export interface Spot { id: string; title: string; sub: string; lat: number; lng: number }
export const ME = "me";

/** Words for "anything", so "things to do near Byron" shows everything there. */
const ANYTHING = /^((some )?(things?|stuff|places?|somewhere|anything|something|what)( (to do|to go|to see|fun|is there))?|fun|ideas)?$/i;
const FOOD = /^(food|(places|somewhere|where|things)? ?to eat|eat|dinner|lunch|restaurants? and bars?)$/i;

/**
 * Splits "coffee near Wortley" into what and where. "in" and "around" only count with the name of a neighbourhood or
 * landmark (`strict`), because plenty of titles have them ("Shakespeare in the Park").
 */
export function splitWhere(q: string): { what: string; where: string; strict: boolean } | null {
  const s = q.trim().replace(/\s+/g, " ");
  const nearby = /^(.*?)\s?\b(?:nearby|near by|around here|close by)$/i.exec(s);
  if (nearby) return { what: nearby[1].trim(), where: ME, strict: false };
  const m = /^(?:(.*?)\s)?(near|close to|around|in)\s(?:to\s|the\s)?(.+)$/i.exec(s);
  if (!m) return null;
  const where = /^(me|here|my (place|location|house|home))$/i.test(m[3]) ? ME : m[3].trim();
  const strict = /^(in|around)$/i.test(m[2]) && where !== ME;
  if (/^in$/i.test(m[2]) && (where === ME || !m[1])) return null;
  return { what: (m[1] ?? "").trim(), where, strict };
}

/** What someone wants, as the filters the list uses. */
export function picksFor(what: string): Picks {
  const free = /\bfree\b/i.test(what);
  const rest = what.replace(/\bfree\b/i, "").replace(/\s+/g, " ").trim();
  if (FOOD.test(rest)) return { ...NO_PICKS, section: "food", free };
  return { ...NO_PICKS, section: "all", free, q: ANYTHING.test(rest) ? "" : rest };
}

/** The list of places: `near` is a spot's id or "me". What someone typed travels as `what`, so it isn't taken for a search of everything. */
export function findHref(p: Partial<Picks>, near?: string): string {
  const u = new URLSearchParams(picksToParams({ ...NO_PICKS, section: "all", ...p }));
  const q = u.get("q");
  u.delete("q");
  if (q) u.set("what", q);
  if (near) u.set("near", near);
  return `/discover?${new URLSearchParams([["find", "1"], ...u])}`;
}
export function findFromParams(u: URLSearchParams): { picks: Picks; near: string } {
  const v = new URLSearchParams(u);
  v.set("q", u.get("what") ?? "");
  return { picks: picksFromParams(v), near: (u.get("near") ?? "").slice(0, 80) };
}
