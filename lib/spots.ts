// Places added so every idea has somewhere to go on our own map: pottery and dance studios, music
// lessons, yarn and craft shops, curling and chess clubs, spas, driving schools and more, in
// London ("spot_") and Toronto ("tor_spot_"). From Overture Maps Foundation open data (release
// 2026-12-16; CDLA-Permissive-2.0 / Apache-2.0), then checked by eye to drop wrong matches.
import raw from "./data/spots.json";
import type { Database } from "./db";
import { insertActivities } from "./repo";
import type { Activity, Category, Energy, PlaceKind } from "./types";

export interface Spot { id: string; name: string; category: Category; kind: string; also?: string[]; address: string; website: string; lat: number; lng: number; src: string }
export const SPOTS = raw as Spot[];

const ENERGY: Record<Category, Energy> = { food: "low", movement: "high", creative: "low", collecting: "low", travel: "medium", learning: "low", community: "medium", career: "low", nightlife: "medium" };
const CALM = /spa|float|sauna|meditation|yoga/i;
const FREE = /trail|conservation|skatepark|food bank|animal shelter|newcomer|employment|blood|choir/i;

function placeKindFor(kind: string): PlaceKind {
  if (/shop|florist|antiques|market|restore|supplies|farm$/i.test(kind)) return "shop";
  if (/studio|classes|lessons|school|courses|gym$|makerspace/i.test(kind)) return "studio";
  if (/trail|conservation|campground|skatepark|disc golf/i.test(kind)) return "park";
  if (/club|guild|choir|group/i.test(kind) && !/comedy|nightclub/i.test(kind)) return "club";
  return "venue";
}

const FIRST_STEP: Partial<Record<PlaceKind, string>> = {
  shop: "Tell them you're just starting out and ask what a beginner actually needs",
  studio: "Ask about a beginner class or a trial session",
  club: "Ask if visitors can come to a meeting or open night before joining",
  park: "Check conditions and parking before you go",
  venue: "Check what's on and whether you need to book",
};

export function spotActivities(list: Spot[] = SPOTS): Activity[] {
  const createdAt = new Date().toISOString();
  return list.map((s) => {
    const toronto = s.id.startsWith("tor_");
    const placeKind = placeKindFor(s.kind);
    const free = FREE.test(s.kind);
    return {
      id: s.id, title: s.name,
      summary: `${s.kind} at ${s.address.replace(/, ON$/, "")}. Listed from open map data: check hours and prices with them before you go.`,
      category: s.category, tags: [s.kind, ...(s.also ?? [])].map((k) => k.toLowerCase()).concat(toronto ? ["toronto", "map-listing"] : ["map-listing"]),
      costTier: free ? 0 : 1, costText: s.kind, timeText: "Check hours before you go", skillLevel: "any", energy: CALM.test(s.kind) ? "low" : ENERGY[s.category], social: "either",
      location: s.address, howToBegin: [s.website ? "Look at their website for hours and prices" : "Look them up to check hours", FIRST_STEP[placeKind] ?? FIRST_STEP.venue!, "Save it to your Life Board and pick a day"],
      bookingUrl: s.website || undefined, media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#164a3a,#4f9a6f)" },
      sourceUrl: "https://docs.overturemaps.org/attribution/", permission: "listing", status: "published", isDemo: false, quality: 0.45, createdAt,
      address: s.address, lat: s.lat, lng: s.lng, website: s.website || undefined, placeKind,
    };
  });
}

/** Adds any of these places not in the database yet. Cheap when nothing is missing. */
export async function seedSpots(db: Database): Promise<boolean> {
  try {
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from activities where id like 'spot\\_%' or id like 'tor\\_spot\\_%'");
    if (n < SPOTS.length) await db.transaction((tx) => insertActivities(tx, spotActivities()));
    return true;
  } catch (e) {
    console.error("seedSpots", (e as Error).message);
    return false;
  }
}
