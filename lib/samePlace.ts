// Some places came in from two sources (a brewery as a bar and as a brewery, a dojo from our own research and
// from map data), so lists, search and the map showed them twice. One of the two stays, and it takes on the
// other's kinds so every filter still finds it. The other keeps its own page: saved links and boards still work.
import type { Activity } from "./types";

/** Pairs the name and address don't give away: the one to hide, and the one that stays. */
export const TWINS: Record<string, string> = {
  "osm_node_1725888624": "cls_victory-ma",
  "spot_dc7b8d007bba4edc": "ldn_komoka",
  "mst_forest-city-film-festival": "fest_forest-city-film-festival",
  // Old names for the same building, or a second pin on it
  "tor_osm_b609861ad1754a60": "tor_osm_7e821149cac64825", // Budweiser Stage, now RBC Amphitheatre
  "tor_osm_b96c685b549c49dd": "tor_osm_82f57b9b7e48426c", // Sony Centre, now Meridian Hall
  "tor_eat_1fa42647298a403d": "tor_steam-whistle",
  "tor_eat_1bbf6e48ba3640b7": "tor_bellwoods",
  "tor_eat_0408a974f3c6462c": "tor_eat_363c07e3574d4304",
  "tor_eat_bdde0d9fdc4542dc": "tor_eat_3867908eddd0440d",
  "tor_eat_56a20a41abfc4360": "tor_eat_0d04bef3da004218",
  "tor_osm_cb564ba8eec44997": "tor_osm_b0be7832e12040c6",
  "eat_n6867741571": "ldn_toboggan",
  "osm_node_6468042988": "mst_fleetway",
  "osm_node_9018011584": "mst_flying-squirrel",
  "osm_node_6001394519": "mst_heroes-comics",
  "osm_node_6985351652": "mst_jonathon-bancroft-snell-gallery",
  "spot_73c124a72db94ffe": "mst_the-mana-lounge",
  "spot_dcb0d5f8ad2143e3": "mst_game-cycle-wharncliffe",
  "osm_node_8147836319": "ldn_anderson",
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
