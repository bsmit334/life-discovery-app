// Extra real places for hobbies: garden centres, older adult centres and the bridge club. Garden centres from OpenStreetMap
// (© OpenStreetMap contributors, ODbL), Dec 20, 2026. A place without its own website links
// to a map search. The centres and the bridge club were read on their own or the City's pages, Dec 25, 2026.
import { unsplash } from "./photos";
import type { Activity, Category } from "./types";

interface HobbyPlace {
  id: string; name: string; address: string; lat: number; lng: number; website: string; osm: string; tags: string[]; summary: string;
  /** Left out for a garden centre. */
  other?: { category: Category; type: string; time: string; steps: string[]; placeKind: Activity["placeKind"] };
}
const CENTRE = {
  category: "community" as const, type: "Older adult centre", time: "Weekday programs, check the schedule", placeKind: "venue" as const,
  steps: ["Call or drop in and ask to look around", "Pick one program from the City's schedule", "Bring a friend the first time, or offer to go with someone"],
};

export const HOBBY_PLACES: HobbyPlace[] = [
  { id: "hob_heemans", name: "Heeman's Garden Centre", address: "20422 Nissouri Rd, Thames Centre", lat: 43.04076, lng: -81.12415, website: "https://heeman.ca", osm: "way/827418472", tags: ["plants", "garden-centre", "houseplants"], summary: "Big family-run garden centre and greenhouses just northeast of London. Wander the greenhouses in winter for an instant mood boost, and pick up an easy houseplant on the way out." },
  { id: "hob_am-garden", name: "A&M Garden Centre", address: "Colonel Talbot Rd", lat: 42.91176, lng: -81.30512, website: "", osm: "node/7009848725", tags: ["plants", "garden-centre"], summary: "Garden centre in London's southwest on Colonel Talbot Road: plants, soil and outdoor garden supplies." },
  { id: "hob_kiwanis-seniors", name: "Kiwanis Seniors' Community Centre", address: "78 Riverside Dr", lat: 42.98271, lng: -81.2612, website: "https://london.ca/living-london/recreation/seniors-recreation-opportunities", osm: "way/188286578", tags: ["card-games", "older-adults", "dance", "woodcarving"], other: CENTRE,
    summary: "A City of London centre for adults 55 and older, beside the river. Members play bridge, euchre and cribbage, and there's line dancing, woodcarving, shuffleboard, singing, fitness, day trips and lunch. A yearly membership comes with two guest visits." },
  { id: "hob_hamilton-road-seniors", name: "Hamilton Road Seniors' Community Centre", address: "525 Hamilton Rd", lat: 42.98027, lng: -81.2156, website: "https://london.ca/living-london/recreation/seniors-recreation-opportunities", osm: "node/2016933856", tags: ["card-games", "older-adults", "dance", "stained-glass"], other: CENTRE,
    summary: "A City of London centre for adults 55 and older in the east end. There's stained glass, line and Scottish country dancing, cards, darts, a drama group, diamond art, guitar, fitness, bingo and day trips. A yearly membership comes with two guest visits." },
  { id: "hob_london-bridge-centre", name: "London Bridge Centre", address: "1106 Dearness Dr, Unit 9", lat: 42.93196, lng: -81.22004, website: "https://site.pianola.net/london-bridge-centre", osm: "way/190665154", tags: ["card-games", "bridge-card-game"],
    other: { category: "collecting", type: "Card club", time: "An afternoon or evening game", placeKind: "club", steps: ["Look at the current courses and games for newer players", "Call before your first game so they can find you a partner", "Learn the basics at home with a deck of cards"] },
    summary: "A club for the card game bridge in south London, with lessons from beginner to advanced and several games a week. It's the place to go if you've always meant to learn." },
];

export function hobbyActivities(): Activity[] {
  const createdAt = new Date().toISOString();
  return HOBBY_PLACES.map((p) => {
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.address} ON`)}`;
    return {
      id: p.id, title: p.name, summary: p.summary, category: p.other?.category ?? "creative", tags: [...p.tags, "local"], costTier: 1, costText: p.other?.type ?? "Garden centre", timeText: p.other?.time ?? "An hour of wandering",
      skillLevel: "any", energy: "low", social: p.other ? "social" : "either", location: p.address,
      howToBegin: p.other?.steps ?? ["Ask staff for a plant that suits the light in your room", "Start with one easy plant and a pot with a drainage hole", "Check seasonal hours before you go"],
      bookingUrl: p.website || map,
      media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#43e97b,#38f9d7)", url: unsplash("1772907952251-09e722aafa6a", 600, 1.2), large: unsplash("1772907952251-09e722aafa6a", 1100) },
      sourceUrl: `https://www.openstreetmap.org/${p.osm}`, permission: "listing", status: "published", isDemo: false, quality: 0.55, createdAt,
      address: p.address, lat: p.lat, lng: p.lng, website: p.website || undefined, placeKind: p.other?.placeKind ?? "shop",
    };
  });
}
