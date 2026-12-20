// Gyms, pools, rinks and rec centres in London, Ontario, from OpenStreetMap
// (© OpenStreetMap contributors, ODbL), collected Dec 20, 2026. Brand websites are each
// chain's own site; City pools, arenas and community centres link to london.ca.
import raw from "./data/gyms.json";
import { unsplash } from "./photos";
import type { Activity } from "./types";

export interface Gym { id: string; name: string; kind: "Gym" | "Pool" | "Arena & rink" | "Rec centre" | "Yoga studio"; address: string; lat: number; lng: number; website: string; chain: boolean; osm?: string; src?: string }
export const GYMS = raw as Gym[];

export const GYM_PHOTO: Record<Gym["kind"], string> = {
  Gym: "1761839258420-5c3e2f2e2a74",
  Pool: "1530549387789-4c1017266635",
  "Arena & rink": "1545471977-94cac22e71ed",
  "Rec centre": "1571019613454-1cb2f99b2d8b",
  "Yoga studio": "1544367567-0f2fcb009e0b",
};
const SUMMARY = (c: string): Record<Gym["kind"], string> => ({
  Gym: `A gym in ${c}. Most offer a free trial day or intro session, so try a few before you sign up.`,
  Pool: `A public pool in ${c}. Check the City's schedule for lane swims and leisure swims.`,
  "Arena & rink": `An arena in ${c} with public skating, shinny or leagues depending on the season.`,
  "Rec centre": `A recreation or sports centre in ${c} with drop-in sports, programs or classes.`,
  "Yoga studio": `A yoga studio in ${c}. Look for a beginner class or intro pass.`,
});

export function gymActivities(list: Gym[] = GYMS, city = "London"): Activity[] {
  const createdAt = new Date().toISOString();
  const summary = SUMMARY(city);
  return list.map((g) => ({
    id: g.id, title: g.name, summary: summary[g.kind], category: "movement", tags: ["gym-and-sport", g.kind.toLowerCase(), ...(g.chain ? ["chain"] : ["local"])],
    costTier: 1, costText: g.kind, timeText: "Check hours before you go", skillLevel: "any", energy: "high", social: "either", location: g.address,
    howToBegin: ["Ask about a free trial or day pass", "Go at a quiet time (mid-afternoon) for your first visit", "Bring a lock, water and a towel"],
    bookingUrl: g.website || undefined,
    media: { kind: "image", emoji: "🏋️", gradient: "linear-gradient(160deg,#43e97b,#38f9d7)", url: unsplash(GYM_PHOTO[g.kind], 600, 1.15), large: unsplash(GYM_PHOTO[g.kind], 1100) },
    sourceUrl: g.osm ? `https://www.openstreetmap.org/${g.osm}` : "https://docs.overturemaps.org/attribution/", permission: "listing", status: "published", isDemo: false, quality: 0.5, createdAt,
    address: g.address, lat: g.lat, lng: g.lng, website: g.website || undefined, placeKind: "gym",
  }));
}
