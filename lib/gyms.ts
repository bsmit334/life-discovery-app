// Gyms, pools, rinks and rec centres in London, Ontario, from OpenStreetMap
// (© OpenStreetMap contributors, ODbL), collected Dec 20, 2026. Brand websites are each
// chain's own site; City pools, arenas and community centres link to london.ca.
import raw from "./data/gyms.json";
import classRaw from "./data/classes.json";
import { unsplash } from "./photos";
import type { Activity } from "./types";

export type GymKind = "Gym" | "Pool" | "Arena & rink" | "Rec centre" | "Yoga studio" | "Boxing & Muay Thai" | "BJJ & MMA" | "Martial arts" | "Dance & pole" | "Spin & pilates" | "Axe & archery";
export interface Gym { id: string; name: string; kind: GymKind; address: string; lat: number; lng: number; website: string; chain: boolean; osm?: string; src?: string; styles?: string[] }
// Class studios (boxing, Muay Thai, BJJ, martial arts, pole, spin, pilates) were added from each
// studio's own website and public directories, Dec 20, 2026; addresses geocoded with OpenStreetMap.
export const CLASS_STUDIOS = classRaw as Gym[];
export const GYMS = [...(raw as Gym[]), ...CLASS_STUDIOS];
export const CLASS_KINDS: GymKind[] = ["Boxing & Muay Thai", "BJJ & MMA", "Martial arts", "Dance & pole", "Spin & pilates", "Axe & archery"];

export const GYM_PHOTO: Record<GymKind, string> = {
  "Boxing & Muay Thai": "1773289337835-7703c1f03d59",
  "BJJ & MMA": "1564415315949-7a0c4c73aab4",
  "Martial arts": "1555597408-26bc8e548a46",
  "Dance & pole": "1524594152303-9fd13543fe6e",
  "Spin & pilates": "1520877880798-5ee004e3f11e",
  "Axe & archery": "1444228250525-3d441b642d12",
  Gym: "1761839258420-5c3e2f2e2a74",
  Pool: "1530549387789-4c1017266635",
  "Arena & rink": "1545471977-94cac22e71ed",
  "Rec centre": "1571019613454-1cb2f99b2d8b",
  "Yoga studio": "1544367567-0f2fcb009e0b",
};
const SUMMARY = (c: string): Record<GymKind, string> => ({
  "Boxing & Muay Thai": `A striking gym in ${c}: boxing, Muay Thai or kickboxing classes. Most welcome total beginners and lend gloves for a first class.`,
  "BJJ & MMA": `A grappling and MMA gym in ${c}. Beginner fundamentals classes are the place to start; many offer a free first class.`,
  "Martial arts": `A martial arts school in ${c} with adult classes. Ask about a free trial class before you buy a uniform.`,
  "Dance & pole": `A dance and pole fitness studio in ${c} with beginner classes. No experience or flexibility needed to start.`,
  "Axe & archery": `Axe throwing, knife throwing and archery lanes in ${c}, with coaches and a bar. Book a lane for a group night out.`,
  "Spin & pilates": `A boutique fitness studio in ${c}. Book your first class online and arrive 10 minutes early for setup.`,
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
    id: g.id, title: g.name, summary: summary[g.kind], category: "movement",
    tags: ["gym-and-sport", g.kind.toLowerCase(), ...(g.styles ?? []), ...(g.styles ? ["classes"] : []), ...(g.chain ? ["chain"] : ["local"])],
    costTier: 1, costText: g.kind, timeText: g.styles ? "Check the class schedule" : "Check hours before you go", skillLevel: "any", energy: "high", social: "either", location: g.address,
    howToBegin: g.styles
      ? ["Check the class schedule on their website and pick a beginner or fundamentals class", "Ask about a free or discounted first class", "Arrive 10–15 minutes early, tell the coach it's your first time, bring water"]
      : ["Ask about a free trial or day pass", "Go at a quiet time (mid-afternoon) for your first visit", "Bring a lock, water and a towel"],
    bookingUrl: g.website || undefined,
    media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#43e97b,#38f9d7)", url: unsplash(GYM_PHOTO[g.kind], 600, 1.15), large: unsplash(GYM_PHOTO[g.kind], 1100) },
    sourceUrl: g.osm ? `https://www.openstreetmap.org/${g.osm}` : g.src ? "https://docs.overturemaps.org/attribution/" : g.website || undefined, permission: "listing", status: "published", isDemo: false, quality: 0.5, createdAt,
    address: g.address, lat: g.lat, lng: g.lng, website: g.website || undefined, placeKind: "gym",
  }));
}
