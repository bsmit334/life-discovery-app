// Extra real places for passion guides (plants). Garden centres from OpenStreetMap
// (© OpenStreetMap contributors, ODbL), Dec 20, 2026. A place without its own website links
// to a map search.
import { unsplash } from "./photos";
import type { Activity } from "./types";

export const HOBBY_PLACES = [
  { id: "hob_heemans", name: "Heeman's Garden Centre", address: "20422 Nissouri Rd, Thames Centre", lat: 43.04076, lng: -81.12415, website: "https://heeman.ca", osm: "way/827418472", tags: ["plants", "garden-centre", "houseplants"], summary: "Big family-run garden centre and greenhouses just northeast of London. Wander the greenhouses in winter for an instant mood boost, and pick up an easy houseplant on the way out." },
  { id: "hob_am-garden", name: "A&M Garden Centre", address: "Colonel Talbot Rd", lat: 42.91176, lng: -81.30512, website: "", osm: "node/7009848725", tags: ["plants", "garden-centre"], summary: "Garden centre in London's southwest on Colonel Talbot Road: plants, soil and outdoor garden supplies." },
];

export function hobbyActivities(): Activity[] {
  const createdAt = new Date().toISOString();
  return HOBBY_PLACES.map((p) => {
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.address} ON`)}`;
    return {
      id: p.id, title: p.name, summary: p.summary, category: "creative", tags: [...p.tags, "local"], costTier: 1, costText: "Garden centre", timeText: "An hour of wandering",
      skillLevel: "any", energy: "low", social: "either", location: p.address,
      howToBegin: ["Ask staff for a plant that suits the light in your room", "Start with one easy plant and a pot with a drainage hole", "Check seasonal hours before you go"],
      bookingUrl: p.website || map,
      media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#43e97b,#38f9d7)", url: unsplash("1772907952251-09e722aafa6a", 600, 1.2), large: unsplash("1772907952251-09e722aafa6a", 1100) },
      sourceUrl: `https://www.openstreetmap.org/${p.osm}`, permission: "listing", status: "published", isDemo: false, quality: 0.55, createdAt,
      address: p.address, lat: p.lat, lng: p.lng, website: p.website || undefined, placeKind: "shop",
    };
  });
}
