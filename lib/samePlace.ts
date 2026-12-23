// Some places came in from two sources (a brewery as a bar and as a brewery, a dojo from our own research and
// from map data), so lists, search and the map showed them twice. One of the two stays, and it takes on the
// other's kinds so every filter still finds it. The other keeps its own page: saved links and boards still work.
import type { Activity } from "./types";

/** Pairs the name and address don't give away: the one to hide, and the one that stays. */
export const TWINS: Record<string, string> = {
  "osm_node_1725888624": "cls_victory-ma",
  "spot_dc7b8d007bba4edc": "ldn_komoka",
  "mst_forest-city-film-festival": "fest_forest-city-film-festival",
};

const plain = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/^the /, "").replace(/[^\p{L}\p{N}]+/gu, "");

/** "nickelbrookbrewingco|1589the": the name, the street number and the first word of the street. */
function keyOf(a: Activity): string | undefined {
  const m = /\b(\d+[a-z]?)\s+(\p{L}+)/iu.exec(a.address ?? "");
  return m && a.placeKind && !a.submittedBy && !a.businessId ? `${plain(a.title)}|${m[1].toLowerCase()}${m[2].toLowerCase()}` : undefined;
}

/** Pages written by hand first, then restaurants, then whichever we know more about. */
const worth = (a: Activity) =>
  (/^(tor_)?(eat|gym|osm|spot|sty)_/.test(a.id) ? 0 : 8) + (a.placeKind === "eatery" ? 4 : 0) + (a.website ? 2 : 0) + (a.media.site ? 1 : 0);

export function oncePerPlace(list: Activity[]): Activity[] {
  const best = new Map<string, Activity>();
  const hidden = new Map<string, string>();
  const ids = new Set(list.map((a) => a.id));
  for (const a of list) {
    const twin = TWINS[a.id];
    if (twin && ids.has(twin)) { hidden.set(a.id, twin); continue; }
    const k = keyOf(a);
    if (!k) continue;
    const b = best.get(k);
    if (!b) { best.set(k, a); continue; }
    const [keep, drop] = worth(a) > worth(b) ? [a, b] : [b, a];
    best.set(k, keep);
    hidden.set(drop.id, keep.id);
  }
  if (!hidden.size) return list;
  const stays = (id: string): string => (hidden.has(id) ? stays(hidden.get(id)!) : id);
  const extra = new Map<string, Set<string>>();
  for (const a of list) if (hidden.has(a.id)) {
    const to = stays(a.id);
    const s = extra.get(to) ?? new Set<string>();
    for (const t of [...a.tags, ...(/^[A-Z][^\d$]*$/.test(a.costText) && !/check|free|price/i.test(a.costText) ? [a.costText.toLowerCase()] : [])]) s.add(t);
    extra.set(to, s);
  }
  return list.filter((a) => !hidden.has(a.id)).map((a) => (extra.has(a.id) ? { ...a, tags: [...new Set([...a.tags, ...extra.get(a.id)!])] } : a));
}
