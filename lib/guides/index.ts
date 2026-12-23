import { unsplash } from "../photos";
import type { Activity } from "../types";
import { BIG_TRIPS } from "./travel";
import { RECIPES } from "./recipes";
import { CAREER_GUIDES } from "./career";
import { QUICK_WORKOUTS } from "./gym";
import { OUTDOORS, TEAMS } from "./teams";
import { CLASS_GUIDES } from "./classes";
import { HOBBY_GUIDES } from "./hobbies";
import { STYLE_GUIDES } from "./style";
import { HOOD_GUIDES } from "./hoods";
import { HUSTLE_GUIDES } from "../hustles";
import { PROGRAM_GUIDES } from "../programs";
import type { Guide } from "./types";

export const ALL_GUIDES: Guide[] = [...BIG_TRIPS, ...RECIPES, ...CAREER_GUIDES, ...QUICK_WORKOUTS, ...PROGRAM_GUIDES, ...CLASS_GUIDES, ...STYLE_GUIDES, ...HOBBY_GUIDES, ...OUTDOORS, ...TEAMS, ...HUSTLE_GUIDES];
// Toronto neighbourhood guides have tor_ ids and are seeded with the rest of Toronto (lib/toronto).
export { HOOD_GUIDES };
const BY_ID = new Map([...ALL_GUIDES, ...HOOD_GUIDES].map((g) => [g.id, g]));
export const guideFor = (id: string) => BY_ID.get(id);

const GRADIENT: Record<string, string> = {
  food: "linear-gradient(160deg,#ff9a62,#ff5e62)",
  travel: "linear-gradient(160deg,#4facfe,#00c9a7)",
  career: "linear-gradient(160deg,#667eea,#764ba2)",
  learning: "linear-gradient(160deg,#f6d365,#fda085)",
  movement: "linear-gradient(160deg,#43e97b,#38f9d7)",
  community: "linear-gradient(160deg,#fa709a,#fee140)",
};

export function guideActivities(list: Guide[] = ALL_GUIDES): Activity[] {
  const createdAt = new Date().toISOString();
  return list.map((g) => ({
    id: g.id,
    title: g.title,
    summary: g.summary,
    category: g.category,
    tags: g.tags,
    costTier: g.costTier,
    costText: g.costText,
    timeText: g.timeText,
    skillLevel: "beginner",
    energy: g.energy,
    social: g.social,
    location: g.address,
    howToBegin: g.steps,
    bookingUrl: g.website ?? g.links[0]?.url,
    media: { kind: "image", emoji: "", gradient: GRADIENT[g.category] ?? GRADIENT.travel, url: unsplash(g.photos[0], 600, 1.3), large: unsplash(g.photos[0], 1100) },
    sourceUrl: g.links[0]?.url,
    permission: "owned",
    status: "published",
    isDemo: false,
    quality: 0.8,
    createdAt,
    address: g.address,
    lat: g.lat,
    lng: g.lng,
    website: g.website,
    placeKind: g.lat != null ? "venue" : undefined,
  }));
}

let guideMap: Map<string, Activity> | undefined;
/**
 * Guides are seeded once, so rows already in the database keep the text and photo they were
 * first written with. Read-time refresh: show the current copy from code for any gd_ activity.
 */
export function refineGuide(a: Activity): Activity {
  if (!a.id.startsWith("gd_")) return a;
  guideMap ??= new Map(guideActivities().map((g) => [g.id, g]));
  const g = guideMap.get(a.id);
  if (!g) return a;
  return { ...a, title: g.title, summary: g.summary, howToBegin: g.howToBegin, costTier: g.costTier, costText: g.costText, timeText: g.timeText, media: { ...g.media, site: a.media.site } };
}
