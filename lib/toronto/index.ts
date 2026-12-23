// Toronto: the second city. Everything here has an id starting "tor_" (see lib/cities.ts).
//  - places.json: hand-picked places, checked Dec 20, 2026 against each venue's own site and
//    Overture Maps (locations). Prices and hours change, so we show a cost level and link out.
//  - eateries.json, gyms.json, classes.json, venues.json: independent places to eat, gyms/pools/rinks, and
//    parks, shops, galleries, music venues and more, from Overture Maps Foundation open data
//    (release 2026-12-16; sources include Meta, Microsoft and Foursquare; CDLA-Permissive-2.0 /
//    Apache-2.0). OpenStreetMap's bulk API was down when this was collected, so Toronto uses
//    Overture instead; listings keep their Overture id in `src`.
//  - trips.ts: day and weekend trips from Toronto.
import curated from "../data/toronto/places.json";
import eateriesRaw from "../data/toronto/eateries.json";
import gymsRaw from "../data/toronto/gyms.json";
import classesRaw from "../data/toronto/classes.json";
import venuesRaw from "../data/toronto/venues.json";
import festivalsRaw from "../data/toronto/festivals.json";
import type { Database } from "../db";
import { eateryActivities, withoutLostSites, type Eatery } from "../eateries";
import { gymActivities, type Gym } from "../gyms";
import { styleActivities, type StyleShop } from "../style";
import { guideActivities, HOOD_GUIDES } from "../guides";
import styleRaw from "../data/toronto/style.json";
import type { LondonPlace } from "../london";
import { unsplash } from "../photos";
import { insertActivities } from "../repo";
import type { Activity, Category, Energy, PlaceKind } from "../types";
import { TORONTO_TRIPS } from "./trips";
import { IDEAS, ideaActivity } from "../master";
import { LONDON_ONLY_IDEAS, TORONTO_STARTS, TORONTO_SUMMARIES } from "./ideas";

export const TORONTO_PLACES = curated as unknown as LondonPlace[];
export const TORONTO_EATERIES = withoutLostSites(eateriesRaw as unknown as Eatery[]);
/** Gyms, pools and rinks, then class studios (boxing, BJJ, martial arts, dance and pole, spin and pilates). */
export const TORONTO_STYLE = styleRaw as unknown as StyleShop[];
export const TORONTO_GYMS = [...(gymsRaw as unknown as Gym[]), ...(classesRaw as unknown as Gym[])];

export interface Venue { id: string; name: string; category: Category; kind: string; area: string; address: string; website: string; lat: number; lng: number; src: string }
export const TORONTO_VENUES = venuesRaw as unknown as Venue[];

const ENERGY: Record<Category, Energy> = { food: "low", movement: "high", creative: "low", collecting: "low", travel: "medium", learning: "low", community: "medium", career: "low", nightlife: "medium" };
// Unsplash photos per kind of venue (illustrative, not of the venue itself).
const KIND_PHOTO: Record<string, string> = {
  Park: "1501594907352-04cda38ebc29", Beach: "1507525428034-b723cf961d3e", Trail: "1551632811-561732d1e306", "Dog park": "1548199973-03cce0bbc87b",
  "Golf course": "1587174486073-ae5e5cff23aa", "Tennis courts": "1554068865-24cecd4e34b8", "Basketball court": "1551543801-fb7bdeb9fc4a", "Climbing gym": "1522163182402-834f871fd851",
  Campground: "1504280390367-361c6d9f38f4", Paddling: "1480480565647-1c4385c7c0bf", Zoo: "1534567153574-2b12153a87f0", Garden: "1585320806297-9794b3e4eeae",
  Library: "1521587760476-6c12a4b040da", Museum: "1566127444979-b3d2b654e3d7", Gallery: "1531058020387-3be344556be6", Theatre: "1503095396549-807759245b35",
  Cinema: "1489599849927-2ee91cede3ba", "Live music": "1501386761578-eac5c94b800a", "Comedy club": "1585699324551-f6c309eedeca", Nightclub: "1566737236500-c8ac43014a67",
  Karaoke: "1516280440614-37939bbacd81", Billiards: "1611068813580-b07ef920964b", Bowling: "1650314200456-a19942fd1c19", Arcade: "1511882150382-421056c89033",
  "Escape room": "1590005354167-6da97870c757", "Dance studio": "1508700929628-666bc8bd84ea", "Art classes": "1513364776144-60967b0f800f", "Music lessons": "1511379938547-c1f69419868d",
  "Cooking classes": "1556910103-1c02745aae4d", "Language school": "1546410531-bb4caa6b424d", Coworking: "1497366216548-37526070297c", Bookshop: "1526243741027-444d633d7365",
  "Comic shop": "1588497859490-85d1c17db96d", "Game shop": "1493711662062-fa541adb3fc8", "Hobby shop": "1558060370-d644479cb6f7", "Toy shop": "1558060370-d644479cb6f7",
  "Art shop": "1513364776144-60967b0f800f", "Music shop": "1511379938547-c1f69419868d", "Record shop": "1483412033650-1015ddeb83d1", Antiques: "1551029506-0807df4e2031",
  "Flea market": "1551029506-0807df4e2031", "Thrift shop": "1567401893414-76b7b1e5a7a5", "Vintage shop": "1567401893414-76b7b1e5a7a5", "Bike shop": "1485965120184-e220f721d03e",
  "Outdoor shop": "1504280390367-361c6d9f38f4", "Skate shop": "1547447134-cd3f5c716030", Brewery: "1778034951254-63452b7b77cd", Distillery: "1470337458703-46ad1756a187",
  Winery: "1581630504140-9831ebc960a0", "Farmers' market": "1488459716781-31db52582fe9", Stadium: "1580748141549-71748dbe0bdc", "Martial arts": "1555597673-b21d5c935865",
};
const DEFAULT_PHOTO = "1517090504586-fde19ea6066f";

function placeKindFor(kind: string): PlaceKind {
  if (/shop|antiques|market/i.test(kind)) return "shop";
  if (/studio|classes|lessons|school/i.test(kind)) return "studio";
  if (/park|beach|trail|garden|campground|courts?$/i.test(kind)) return "park";
  return "venue";
}
const kebab = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function venueActivities(list: Venue[] = TORONTO_VENUES): Activity[] {
  const createdAt = new Date().toISOString();
  return list.map((v) => {
    const photo = KIND_PHOTO[v.kind] ?? DEFAULT_PHOTO;
    const free = /Park|Beach|Trail|Dog park|Library|courts?$/i.test(v.kind);
    return {
      id: v.id, title: v.name,
      summary: `${v.kind} in ${v.area}, Toronto. Listed from open map data: check their website or call before you go.`,
      category: v.category, tags: [kebab(v.kind), kebab(v.area), "toronto", "map-listing"],
      costTier: free ? 0 : 1, costText: free ? "Free" : v.kind, timeText: "Check hours before you go", skillLevel: "any", energy: ENERGY[v.category], social: "either",
      location: v.area, howToBegin: v.website ? ["Check their website for hours and what's on", "Go with a friend the first time", "Post what you found"] : ["Look it up on the map first", "Go with a friend the first time", "Post what you found"],
      bookingUrl: v.website || undefined,
      media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#141e30,#7b4397)", url: unsplash(photo, 600, 1.2), large: unsplash(photo, 1100) },
      sourceUrl: "https://docs.overturemaps.org/attribution/", permission: "listing", status: "published", isDemo: false, quality: 0.45, createdAt,
      address: v.address, lat: v.lat, lng: v.lng, website: v.website || undefined, placeKind: placeKindFor(v.kind),
    };
  });
}

interface Festival { name: string; type: string; timing: string; last: string; venue: string; website: string; status: string }
export const TORONTO_FESTIVALS = festivalsRaw as Festival[];

/** Toronto's big annual festivals, as ideas to plan around ("tor_fest_<slug>"). */
export function festivalActivities(): Activity[] {
  const createdAt = new Date().toISOString();
  const photo = "1533174072545-7a4b6ad7a6c3";
  return TORONTO_FESTIVALS.map((f) => {
    const category: Category = /music|film|theatre|art|comic/i.test(f.type) ? "creative" : /food/i.test(f.type) ? "food" : /running/i.test(f.type) ? "movement" : "community";
    return {
      id: `tor_fest_${kebab(f.name).slice(0, 48)}`, title: f.name,
      summary: `${f.type} in Toronto, usually ${f.timing.toLowerCase()}. ${f.last ? `Last held ${f.last}. ` : ""}${f.status}.`,
      category, tags: ["festival", "annual", kebab(f.type), "toronto"], costTier: 0, costText: "Often free entry", timeText: f.timing, skillLevel: "any",
      energy: "medium", social: "social", location: f.venue || undefined,
      howToBegin: ["Check the website closer to the date", "Volunteer a shift to get in free", "Bring friends"],
      bookingUrl: f.website || undefined, media: { kind: "image", emoji: "", gradient: "linear-gradient(160deg,#141e30,#7b4397)", url: unsplash(photo, 600, 1.2), large: unsplash(photo, 1100) },
      sourceUrl: f.website || undefined, permission: "listing", status: "published", isDemo: false, quality: 0.65, createdAt, address: f.venue || undefined, placeKind: "venue",
    };
  });
}

export const TORONTO_IDEAS = IDEAS.filter((i) => !LONDON_ONLY_IDEAS.has(i.key));

/** The master-list ideas with Toronto places to start ("tor_idea_<key>"). */
export async function torontoIdeaActivities(): Promise<Activity[]> {
  const { demoPhoto } = await import("../seed");
  const createdAt = new Date().toISOString();
  return TORONTO_IDEAS.map((i) => ideaActivity(i, demoPhoto, TORONTO_STARTS[i.key] ?? "", "Toronto", "tor_idea_", createdAt, TORONTO_SUMMARIES[i.key] ?? i.summary));
}

/** Everything Toronto adds to the activities table. */
export async function torontoActivities(): Promise<Activity[]> {
  const { placeActivity } = await import("../seed");
  const createdAt = new Date().toISOString();
  return [
    ...[...TORONTO_PLACES, ...TORONTO_TRIPS].map((p) => placeActivity(p, "tor_", createdAt)),
    ...eateryActivities(TORONTO_EATERIES),
    ...gymActivities(TORONTO_GYMS, "Toronto"),
    ...styleActivities(TORONTO_STYLE),
    ...guideActivities(HOOD_GUIDES),
    ...venueActivities(),
    ...(await torontoIdeaActivities()),
    ...festivalActivities(),
  ];
}
export const TORONTO_COUNT = TORONTO_PLACES.length + TORONTO_TRIPS.length + TORONTO_EATERIES.length + TORONTO_GYMS.length + TORONTO_STYLE.length + HOOD_GUIDES.length + TORONTO_VENUES.length + TORONTO_IDEAS.length + TORONTO_FESTIVALS.length;

/** Adds any Toronto listings not in the database yet. Cheap when nothing is missing. */
export async function seedToronto(db: Database): Promise<boolean> {
  try {
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from activities where id like 'tor\\_%' and id not like 'tor\\_spot\\_%' and id not like 'tor\\_lg\\_%'");
    const list = await torontoActivities();
    if (n >= TORONTO_COUNT) {
      // Count can match while new ids are missing (a later batch swapped some listings), so probe a few.
      const probe = list.filter((_, i) => i % 500 === 0 || i === list.length - 1).map((a) => a.id);
      const [{ m }] = await db.query<{ m: number }>("select count(*)::int as m from activities where id = any($1)", [probe]);
      if (m === probe.length) return true;
    }
    // Big list: insert in a few transactions so one slow chunk doesn't hold everything.
    for (let i = 0; i < list.length; i += 1000) await db.transaction((tx) => insertActivities(tx, list.slice(i, i + 1000)));
    return true;
  } catch (e) {
    console.error("seedToronto", (e as Error).message);
    return false;
  }
}
