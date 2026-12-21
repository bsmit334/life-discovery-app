// Fashion and style shops in London, Ontario: thrift, vintage, boutiques and menswear.
// Collected Dec 20, 2026 from OpenStreetMap (© OpenStreetMap contributors, ODbL), Tourism London's
// shopping guides, the Old East Village BIA and each shop's own site. Addresses geocoded with
// OpenStreetMap. Shops with no website of their own link to a map search instead.
import raw from "./data/style.json";
import { unsplash } from "./photos";
import type { Activity } from "./types";

export type StyleKind = "Thrift" | "Vintage" | "Boutique" | "Menswear";
export interface StyleShop { id: string; name: string; kind: StyleKind; address: string; lat: number; lng: number; website: string; chain: boolean; osm: string; src?: string; note: string }
export const STYLE_SHOPS = raw as StyleShop[];
export const STYLE_KINDS: StyleKind[] = ["Thrift", "Vintage", "Boutique", "Menswear"];

export const STYLE_PHOTO: Record<StyleKind, string> = {
  Thrift: "1759630814559-f9fffe187384",
  Vintage: "1520006403909-838d6b92c22e",
  Boutique: "1764779169349-a5adca68947c",
  Menswear: "1763771444795-85740205e3e9",
};
const TAGS: Record<StyleKind, string[]> = {
  Thrift: ["thrift", "second-hand", "budget"],
  Vintage: ["vintage", "second-hand"],
  Boutique: ["boutique", "local-brands"],
  Menswear: ["menswear", "tailoring"],
};
const BEGIN: Record<StyleKind, string[]> = {
  Thrift: ["Set a budget ($20 goes far) and one thing you're hunting for", "Check the tag colour or sale board: most thrift stores discount a colour each week", "Try everything on, and check seams, zips and armpits before you pay"],
  Vintage: ["Go with an era or vibe in mind (70s denim, 90s sportswear)", "Ask the owner what just came in; they know their racks", "Check fabric tags: wool, cotton and leather age better than synthetics"],
  Boutique: ["Browse once without buying to learn what they carry", "Ask staff to pull a few things in your size and style", "Follow them online for new arrivals and sales"],
  Menswear: ["Go in knowing what it's for (a wedding, interviews, everyday)", "Ask them to show you how a jacket should fit at the shoulders", "Budget for tailoring: a hemmed trouser and taken-in jacket change everything"],
};
const mapSearch = (s: StyleShop) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address.includes("Toronto") ? `${s.name} ${s.address}` : `${s.name} ${s.address} London ON`)}`;

export function styleActivities(list: StyleShop[] = STYLE_SHOPS): Activity[] {
  const createdAt = new Date().toISOString();
  return list.map((s) => ({
    id: s.id, title: s.name, summary: s.note, category: "creative",
    tags: ["fashion", "style", "shopping", ...TAGS[s.kind], ...(/sneaker/i.test(s.note) ? ["sneakers"] : []), s.chain ? "chain" : "local"],
    costTier: s.kind === "Thrift" ? 1 : s.kind === "Vintage" ? 1 : 2, costText: s.kind, timeText: "An hour or two of browsing",
    skillLevel: "any", energy: "low", social: "either", location: s.address,
    howToBegin: BEGIN[s.kind],
    bookingUrl: s.website || mapSearch(s),
    media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#f6d365,#fda085)", url: unsplash(STYLE_PHOTO[s.kind], 600, 1.2), large: unsplash(STYLE_PHOTO[s.kind], 1100) },
    sourceUrl: s.osm ? `https://www.openstreetmap.org/${s.osm}` : s.src ? "https://docs.overturemaps.org/attribution/" : s.website || mapSearch(s), permission: "listing", status: "published", isDemo: false, quality: 0.55, createdAt,
    address: s.address, lat: s.lat, lng: s.lng, website: s.website || undefined, placeKind: "shop",
  }));
}
