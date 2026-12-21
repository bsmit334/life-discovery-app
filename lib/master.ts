// The London master list (researched Dec 20, 2026): real places, hobby and skill ideas, and
// annual festivals. Sources and a verification label are kept on every place so nothing
// unconfirmed is presented as fact. Map data © OpenStreetMap contributors (ODbL).
import places from "./data/master-places.json";
import osm from "./data/osm-places.json";
import ideas from "./data/ideas.json";
import festivals from "./data/festivals.json";
import type { Activity, Category, Energy, PlaceKind, Social } from "./types";

interface MasterPlace { key: string; name: string; category: Category; subtype: string; address: string; website: string; summary: string; source: string; verification: string; lat: number | null; lng: number | null }
interface OsmPlace { id: string; name: string; category: Category; kind: string; address: string; website: string; lat: number; lng: number; osm: string }
export interface Idea { key: string; title: string; summary: string; group: string; sub: string; category: Category; cost: 0 | 1 | 2 | 3; social: Social; setting: string; start: string; photo: number }
interface Festival { name: string; type: string; timing: string; last: string; venue: string; website: string; status: string }

export const MASTER_PLACES = places as MasterPlace[];
export const OSM_PLACES = osm as OsmPlace[];
export const IDEAS = ideas as Idea[];
export const FESTIVALS = festivals as Festival[];
export const MASTER_COUNT = MASTER_PLACES.length + OSM_PLACES.length + IDEAS.length + FESTIVALS.length;

type Photo = (index: number) => { url: string; large: string } | undefined;
const COST_TEXT = ["Free", "Under $25", "$25–75", "$75+"];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
const kebab = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Demo photos (1-based) that suit each category; each listing picks one by its id so the grid varies.
const CAT_PHOTOS: Record<Category, number[]> = {
  food: [4, 1, 3, 5], movement: [7, 6, 8, 9, 11], creative: [16, 12, 13, 15, 17, 14], collecting: [20, 18, 21, 33, 22], travel: [23, 25, 26],
  learning: [28, 27, 29, 31], community: [32, 35, 36, 40, 33], career: [38, 39, 37], nightlife: [34, 36, 14, 10, 33],
};
const pick = (c: Category, key: string) => { let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const l = CAT_PHOTOS[c]; return l[h % l.length]; };
const ENERGY: Record<Category, Energy> = { food: "low", movement: "high", creative: "low", collecting: "low", travel: "medium", learning: "low", community: "medium", career: "low", nightlife: "medium" };
const GRAD = "linear-gradient(160deg,#141e30,#7b4397)";

function kindFor(sub: string): PlaceKind {
  if (/shop|store|cards|comics|record|books|miniatures|coins/i.test(sub)) return "shop";
  if (/studio|pottery|classes|guild|woodshop|stained|cooking|fibre|art classes/i.test(sub)) return "studio";
  if (/park|conservation|nature|toboggan|ski/i.test(sub)) return "park";
  if (/club|troupe|promoter|orchestra|leagues/i.test(sub)) return "club";
  return "venue";
}

/** One master-list idea as an activity, with "where to start" for a city (London ideas use "idea_", Toronto "tor_idea_"). */
export function ideaActivity(i: Idea, photo: Photo, where: string, cityName: string, prefix: string, createdAt: string, summary = i.summary): Activity {
  const media = (n: number, emoji: string) => ({ kind: "image" as const, emoji, gradient: GRAD, ...(photo(n - 1) ?? {}) });
  return {
      id: `${prefix}${i.key}`, title: i.title, summary: where ? `${summary}. Where to start in ${cityName}: ${where}.` : `${summary}.`,
      category: i.category, tags: [kebab(i.group), kebab(i.sub), i.setting.toLowerCase(), "idea"], costTier: i.cost, costText: COST_TEXT[i.cost],
      timeText: "Your pace", skillLevel: "beginner", energy: ENERGY[i.category], social: i.social, location: where || undefined,
      howToBegin: [where ? `Start with: ${where}` : "Find one beginner video or class", "Try it once before buying any gear", "Save it to your board and set a date"],
      media: media(i.group === "Firsts" || i.group === "Travel" || i.key.length % 2 ? pick(i.category, i.key) : i.photo, "✨"), permission: "owned", status: "published", isDemo: false, quality: 0.6, createdAt, placeKind: "idea",
  };
}

export function masterActivities(photo: Photo): Activity[] {
  const createdAt = new Date().toISOString();
  const media = (n: number, emoji: string) => ({ kind: "image" as const, emoji, gradient: GRAD, ...(photo(n - 1) ?? {}) });
  const out: Activity[] = [];

  for (const p of MASTER_PLACES) {
    const unverified = !p.verification.startsWith("Verified");
    out.push({
      id: `mst_${p.key}`, title: p.name,
      summary: p.summary + (unverified ? ` (Details not fully confirmed: ${p.verification.toLowerCase()}. Check before you go.)` : ""),
      category: p.category, tags: [kebab(p.subtype), "master-list", unverified ? "unverified" : "verified"],
      costTier: 1, costText: "Check prices on their site", timeText: "Check hours before you go", skillLevel: "any",
      energy: ENERGY[p.category], social: "either", location: p.address || undefined,
      howToBegin: [p.website ? "Check their website for hours and what's on" : "Look them up before going: details weren't fully confirmed", "Go with a friend the first time", "Save it to your board if you want to come back"],
      bookingUrl: p.website || undefined, media: media(pick(p.category, p.key), "📍"), sourceUrl: p.website || undefined,
      permission: "listing", status: "published", isDemo: false, quality: unverified ? 0.55 : 0.75, createdAt,
      address: /not confirmed|^$/i.test(p.address) ? undefined : p.address, lat: p.lat ?? undefined, lng: p.lng ?? undefined,
      website: p.website || undefined, placeKind: kindFor(p.subtype),
    });
  }

  for (const o of OSM_PLACES) {
    out.push({
      id: o.id, title: o.name, summary: `${o.kind} in London, from OpenStreetMap. We only know where it is: check their details before you go.`,
      category: o.category, tags: [kebab(o.kind), "osm-listing"], costTier: 1, costText: o.kind, timeText: "Check hours before you go", skillLevel: "any",
      energy: ENERGY[o.category], social: "either", location: o.address || undefined,
      howToBegin: ["Look it up to check hours", "Go at a quiet time for your first visit"],
      bookingUrl: o.website || undefined, media: media(pick(o.category, o.id), "📍"), sourceUrl: `https://www.openstreetmap.org/${o.osm}`,
      permission: "listing", status: "published", isDemo: false, quality: 0.4, createdAt,
      address: o.address || undefined, lat: o.lat, lng: o.lng, website: o.website || undefined,
      placeKind: /park|reserve/i.test(o.kind) ? "park" : /shop/i.test(o.kind) ? "shop" : "venue",
    });
  }

  for (const i of IDEAS) out.push(ideaActivity(i, photo, i.start.trim(), "London", "idea_", createdAt));

  for (const f of FESTIVALS) {
    const when = f.last ? `Last held ${f.last}.` : "";
    out.push({
      id: `fest_${slug(f.name)}`, title: f.name,
      summary: `${f.type} in London, usually ${f.timing.toLowerCase()}. ${when} ${f.status}.`.replace(/\s+/g, " ").trim(),
      category: /music|concert|jazz|comic|film|theatre/i.test(f.type) ? "creative" : /food|beer/i.test(f.type) ? "food" : "community",
      tags: ["festival", "annual", kebab(f.type)], costTier: 0, costText: "Often free entry", timeText: f.timing, skillLevel: "any",
      energy: "medium", social: "social", location: f.venue || undefined,
      howToBegin: ["Check the website closer to the date", "Volunteer a shift to get in free", "Bring friends"],
      bookingUrl: f.website || undefined, media: media(pick("community", f.name), "🎪"), sourceUrl: f.website || undefined,
      permission: "listing", status: "published", isDemo: false, quality: 0.65, createdAt, address: f.venue || undefined, placeKind: "venue",
    });
  }
  return out;
}
