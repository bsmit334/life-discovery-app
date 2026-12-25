// The map's sections, and the filters inside each one. Runs in the browser over the city's pins.
// A filter only appears when the city has places for it, so a list here can name kinds one city lacks.
// Kinds come from lib/mapKinds.ts as slugs ("Yoga studio" is yoga-studio).
import { km } from "./geo";
import type { MapPin } from "./mapPins";
import { matchesTerms, searchTerms } from "./search";

export type Section = "all" | "food" | "active" | "courts" | "creative" | "learning" | "community" | "career" | "travel" | "nightlife" | "style";
export const SECTIONS: { id: Section; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "food", label: "Food & drink" },
  { id: "active", label: "Active" },
  { id: "courts", label: "Courts" },
  { id: "nightlife", label: "Nights out" },
  { id: "style", label: "Style & thrift" },
  { id: "creative", label: "Creative" },
  { id: "learning", label: "Learning" },
  { id: "community", label: "Community" },
  { id: "career", label: "Career" },
  { id: "travel", label: "Day trips" },
];
export const isSection = (v: unknown): v is Section => SECTIONS.some((s) => s.id === v);

export interface Option { id: string; label: string; kinds: string[] }
export interface Group { id: string; label: string; options: Option[] }

/** "Label: kind kind" per line. The option's id is its first kind. */
const group = (id: string, label: string, lines: string): Group => ({
  id, label,
  options: lines.trim().split("\n").map((l) => { const [name, kinds] = l.trim().split(": "); const list = kinds.split(" "); return { id: list[0], label: name, kinds: list }; }),
});

/** The first group in a section is also the quick row under the section buttons. */
export const GROUPS: Record<Section, Group[]> = {
  all: [],
  food: [
    group("type", "Type of place", `
      Restaurants: restaurant
      Cafés: cafe
      Bars & pubs: bar-and-pub
      Bakeries & sweets: sweets-and-bakery
      Quick bites: quick-bite
      Breweries & wineries: brewery winery distillery
      Markets: farmers-market market
      Pick-your-own farms: pick-your-own-farm
      Tea shops: tea-shop
      Cooking classes: cooking-classes cooking-school-shop cooking`),
    group("cuisine", "Cuisine", `
      Italian: italian
      Japanese & sushi: japanese-and-sushi
      Chinese: chinese dumplings
      Korean: korean
      Vietnamese: vietnamese
      Thai: thai
      Indian: indian
      Other Asian: asian
      Middle Eastern: middle-eastern
      Greek & Mediterranean: mediterranean-and-greek
      Mexican & Latin: mexican-and-latin
      Caribbean & African: caribbean-and-african
      Canadian & American: canadian-and-american
      Brunch: breakfast-and-brunch brunch
      Pizza: pizza
      Burgers: burgers
      Sandwiches: sandwiches-and-subs
      Wings & chicken: chicken-and-wings
      Steak & BBQ: steak-and-bbq
      Seafood: seafood
      Pub food: pub-food
      Fresh & healthy: fresh-and-healthy
      Coffee: coffee
      Bubble tea: bubble-tea
      Ice cream: ice-cream
      Desserts & donuts: desserts-and-donuts
      Fresh bakery: bakery`),
    group("bar", "Kind of bar", `
      Sports bar: sports-bar
      Cocktail bar: cocktail-bar
      Wine bar: wine-bar
      Irish pub: irish-pub
      LGBTQ+ bar: lgbtq-bar
      Board game café: board-game-cafe
      Live music: live-music`),
    group("diet", "Dietary options, where listed", `
      Vegetarian: vegetarian
      Vegan: vegan
      Halal: halal
      Kosher: kosher
      Gluten-free: gluten-free`),
  ],
  active: [
    group("type", "Activity", `
      Gyms: gym barbell-gym crossfit crossfit-gym personal-training-studio
      Yoga & pilates: yoga-studio pilates-studio pilates yoga barre
      Dance: dance-studio dance dance-and-pole aerial-and-circus-studio
      Combat sports: martial-arts boxing-and-muay-thai bjj-and-mma boxing-gym muay-thai-gym bjj-gym fencing-club
      Spin: spin-studio spin
      Climbing: climbing-gym climbing bouldering
      Swimming: pool swimming
      Skating & arenas: arena-and-rink skating
      Racquet sports: tennis-club tennis-courts tennis tennis-and-pickleball pickleball squash-club badminton-club table-tennis-club
      Golf: golf golf-course mini-golf driving-range indoor-golf golf-simulator disc-golf
      Rec leagues: rec-league sport-and-social-club
      Rec centres: rec-centre community-centre ymca campus-rec-centre youth-club
      Parks: park dog-park garden
      Trails & nature: hiking-trail trail hiking conservation-area nature-reserve nature-area nature
      Beaches: beach
      On the water: paddling rowing-and-paddling-club sailing-club scuba-centre kayaking canoeing water
      Running & cycling: running cycling velodrome bike-co-op
      Winter sports: skiing snowboarding tubing xc-ski-snowshoe toboggan-hill
      Curling & lawn bowling: curling-club lawn-bowling
      Horse riding: horse-riding
      Trampoline & ninja: trampoline-park trampoline trampoline-and-ninja-park obstacle-and-ninja-gym family-fun-park
      Axes, archery & paintball: axe-throwing axe-and-archery archery archery-range paintball
      Skateparks: skatepark
      Spas & recovery: day-spa sauna-and-cold-plunge float-studio
      Gear shops: outdoor-shop outdoor-gear-shop bike-shop skate-shop running-shop fishing-and-tackle-shop`),
    group("style", "Combat sport", `
      Boxing: boxing boxing-gym
      Muay Thai: muay-thai muay-thai-gym
      Kickboxing: kickboxing
      Jiu-jitsu: bjj bjj-gym jiu-jitsu grappling
      MMA: mma
      Wrestling: wrestling
      Karate: karate
      Taekwondo: taekwondo
      Judo: judo
      Kung fu: kung-fu
      Aikido: aikido
      Capoeira: capoeira
      Self-defence: self-defence
      Fencing: fencing-club`),
    group("racquet", "Racquet sport", `
      Tennis: tennis tennis-club tennis-courts tennis-and-pickleball
      Pickleball: pickleball tennis-and-pickleball
      Squash: squash-club
      Badminton: badminton-club
      Table tennis: table-tennis-club`),
  ],
  courts: [
    group("type", "Sport", `
      Basketball: basketball
      Pickleball: pickleball
      Tennis: tennis-courts tennis`),
  ],
  nightlife: [
    group("type", "Kind of night", `
      Live music: live-music club-small-venue concert-hall performance-hall punk-indie-bar music-club orchestra jazz concert
      Nightclubs: nightclub bar-club dancing
      Comedy: comedy-club comedy comedy-series
      Bars & breweries: bar cocktail-bar sports-bar irish-pub wine-bar lgbtq-bar rooftop-bar rooftop-and-patio brewery distillery
      Karaoke: karaoke
      Bowling: bowling bowling-games
      Pool & billiards: billiards
      Arcades & games: arcade games-food bar-games golf-simulators
      Escape rooms: escape-room
      Axes & go-karts: axe-throwing go-karts
      Casinos: casino casino-racing
      Movies: independent-cinema cinema`),
    group("bar", "Kind of bar", `
      Cocktail bar: cocktail-bar
      Sports bar: sports-bar
      Irish pub: irish-pub
      Wine bar: wine-bar
      LGBTQ+ bar: lgbtq-bar
      Rooftop & patio: rooftop-bar rooftop-and-patio
      Brewery or distillery: brewery distillery`),
  ],
  style: [
    group("type", "Kind of shop", `
      Thrift: thrift
      Vintage: vintage vintage-and-second-hand-clothing
      Boutiques: boutique
      Menswear: menswear
      Sneakers: sneakers sneaker-shop`),
  ],
  creative: [
    group("type", "What it is", `
      Galleries & art shops: gallery art-gallery art-shop street-art arts-centre
      Art classes: art-classes class
      Pottery: pottery-studio pottery ceramics paint-your-own-pottery clay
      Theatre & acting: theatre acting-school improv
      Movies: cinema independent-cinema indie-cinema film
      Live music: live-music concert
      Music lessons: music-lessons choir
      Music shops & studios: instrument-shop music-shop rehearsal-and-recording-studio
      Craft & yarn supplies: craft-shop yarn-and-fabric-shop bead-shop fibre-arts weaving-and-spinning-guild
      Wood & glass: woodworking-shop woodshop-makerspace glass-studio stained-glass
      Photography: photo-and-camera-shop
      Flowers & plants: florist plant-shop garden-centre
      Clothing & thrift: thrift vintage boutique menswear
      Tattoo studios: tattoo-studio
      Museums: museum`),
  ],
  learning: [
    group("type", "What it is", `
      Libraries: library
      Museums & galleries: museum gallery art-gallery
      Languages: language-school language sign-language
      Music lessons: music-lessons
      Driving schools: driving-school
      First aid: first-aid-courses
      Meditation: meditation-centre
      Beauty & bartending: beauty-and-barber-school bartending-school
      Zoos, gardens & aquariums: zoo garden aquarium
      History: history
      Astronomy & science: astronomy science`),
  ],
  community: [
    group("type", "What it is", `
      Trading cards & games: trading-card-shop sports-cards game-shop game-store tcg game-store-leagues retro-games-tcg warhammer-shop anime-tcg comics-games tcg-store-play-space tcg-games magic-cards
      Comics & anime: comic-shop comics-cards comics-games comics anime-and-manga-shop
      Books: bookshop used-books rare-books
      Records & movies: record-shop record-store music-shop movie-and-media-shop
      Antiques & flea markets: antiques flea-market cheap-finds
      Toys & hobbies: toy-shop hobby-shop hobby-and-model-shop toys-and-collectibles miniatures
      Video games: video-game-shop retro-games-tcg
      Plants: plant-shop hydroponics-shop
      Coins, watches & sneakers: coin-and-stamp-shop coins-stamps-cards watch-shop sneaker-shop
      Board games & escape rooms: escape-room board-game-cafe board-games chess-club card-club
      Watch sports: stadium watch-sports spectator
      Volunteering: volunteer food-bank animal-shelter habitat-restore blood-donation-centre
      Community centres: community-centre older-adult-centre ymca
      Cultural & newcomer: cultural-centre newcomer-centre lgbtq-group
      Attractions & event halls: attraction convention-centre convention-venue expo-hall events
      Gifts & curiosities: fragrance-shop crystal-and-mineral-shop pop-culture-gifts cat-cafe
      Dog parks: dog-park
      Neighbourhood walks: neighbourhood walk
      Museums: museum`),
  ],
  career: [
    group("type", "What it is", `
      Coworking: coworking
      Employment centres: employment-centre
      Small business help: small-business-centre`),
  ],
  travel: [
    group("type", "Kind of trip", `
      Beaches: beach
      Hiking & nature: hiking nature national-park escarpment
      Waterfalls: waterfall
      Food & wine: food wine market
      Small towns: small-town
      Big city: city city-break
      Museums & history: museum museums history castle indigenous-history
      Shows & sports: theatre sports game-day baseball
      Theme parks & thrills: theme-park thrills adrenaline family-fun
      Skiing: skiing snowboarding
      Camping: campground camping`),
    group("length", "How long", `
      Half day: half-day afternoon-evening
      Full day: full-day
      Weekend: weekend`),
  ],
};

export interface Picks {
  section: Section;
  /** What someone typed. */
  q: string;
  /** Picked options as "group.option". */
  on: string[];
  area: string;
  free: boolean;
  noChains: boolean;
  website: boolean;
  /** Within this many kilometres; 0 is any distance. */
  within: number;
}
export const NO_PICKS: Omit<Picks, "section"> = { q: "", on: [], area: "", free: false, noChains: false, website: false, within: 0 };
export const DISTANCES = [1, 2, 5, 10];
/** Any distance someone types, to a tenth of a kilometre. 0 when it makes no sense. */
export const kmOf = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return n > 0 && n <= 200 ? n : 0; };

/** How many filters are on, not counting the section. */
export const countPicks = (p: Picks) => (p.q.trim() ? 1 : 0) + p.on.length + (p.area ? 1 : 0) + (p.free ? 1 : 0) + (p.noChains ? 1 : 0) + (p.website ? 1 : 0) + (p.within ? 1 : 0);

const split = new Map<string, Set<string>>();
/** Thousands of pins share a few hundred kind lists, so each list is only split once. */
function kindSet(p: MapPin): Set<string> {
  const text = p.kinds ?? "";
  let s = split.get(text);
  if (!s) split.set(text, (s = new Set(text.split(" "))));
  return s;
}
const has = (p: MapPin, o: Option) => { const s = kindSet(p); return o.kinds.some((k) => s.has(k)); };

export function inSection(a: MapPin, f: Section): boolean {
  if (f === "all") return true;
  if (f === "courts") return a.placeKind === "court" || kindSet(a).has("tennis-courts");
  if (f === "style") return a.placeKind === "shop" && !!a.fashion;
  if (f === "active") return a.category === "movement" && a.placeKind !== "court";
  if (f === "community") return a.category === "community" || a.category === "collecting";
  return a.category === f;
}

/** Everyday words for kinds, so "sushi", "bjj" or "coffee shop" typed in the box find the right places. */
const ALSO: Record<string, string> = {
  cafe: "coffee shop", "bar-and-pub": "drinks beer", bjj: "brazilian jiu jitsu", "bjj-gym": "brazilian jiu jitsu", "bjj-and-mma": "brazilian jiu jitsu", thrift: "second hand used clothes",
  "arena-and-rink": "skating hockey ice", pool: "swimming swim", "pilates-studio": "reformer", "middle-eastern": "shawarma falafel", "mexican-and-latin": "tacos burritos",
  "japanese-and-sushi": "ramen", vietnamese: "pho", korean: "bbq", indian: "curry", "trading-card-shop": "pokemon magic", cinema: "movies film", "tennis-courts": "court", "bubble-tea": "boba",
};
const words = new Map<string, string>();
function kindWords(kinds: string): string {
  let w = words.get(kinds);
  if (w === undefined) words.set(kinds, (w = kinds.split(" ").filter((k) => !k.startsWith("is-")).map((k) => `${k.replace(/-/g, " ")} ${ALSO[k] ?? ""}`).join(" ")));
  return w;
}

type Spot = { lat: number; lng: number };
/** The tests one set of picks makes, by name, so each group's counts can leave its own test out. */
function tests(p: Picks, from: Spot): Map<string, (a: MapPin) => boolean> {
  const t = new Map<string, (a: MapPin) => boolean>();
  for (const g of GROUPS[p.section]) {
    const on = g.options.filter((o) => p.on.includes(`${g.id}.${o.id}`));
    if (on.length) t.set(g.id, (a) => on.some((o) => has(a, o)));
  }
  if (p.area) t.set("area", (a) => a.area === p.area);
  if (p.free) t.set("free", (a) => kindSet(a).has("is-free"));
  if (p.noChains) t.set("noChains", (a) => !kindSet(a).has("is-chain"));
  if (p.website) t.set("website", (a) => !!a.site);
  if (p.within) t.set("within", (a) => km(from, a) <= p.within);
  const terms = searchTerms(p.q);
  if (terms.length) t.set("q", (a) => matchesTerms(`${a.title} ${kindWords(a.kinds ?? "")} ${a.area ?? ""} ${a.address ?? ""}`, terms));
  return t;
}

export function filterPins(pins: MapPin[], p: Picks, from: Spot): MapPin[] {
  const t = [...tests(p, from).values()];
  return pins.filter((a) => inSection(a, p.section) && t.every((f) => f(a)));
}

export interface Counted { id: string; label: string; n: number; on: boolean }
export interface FilterCounts {
  groups: { id: string; label: string; options: Counted[] }[];
  areas: { name: string; n: number }[];
  free: number; noChains: number; website: number;
}

/** What each filter would leave, given everything else that's picked. Options no place in this section has are left out. */
export function countFilters(pins: MapPin[], p: Picks, from: Spot): FilterCounts {
  const all = pins.filter((a) => inSection(a, p.section));
  const t = tests(p, from);
  const without = (name: string) => { const rest = [...t].filter(([k]) => k !== name).map(([, f]) => f); return rest.length ? all.filter((a) => rest.every((f) => f(a))) : all; };
  const groups = GROUPS[p.section].map((g) => {
    const left = without(g.id);
    return {
      id: g.id, label: g.label,
      options: g.options.filter((o) => all.some((a) => has(a, o))).map((o) => ({ id: `${g.id}.${o.id}`, label: o.label, n: left.filter((a) => has(a, o)).length, on: p.on.includes(`${g.id}.${o.id}`) })),
    };
  }).filter((g) => g.options.length > 1 || g.options.some((o) => o.on));
  const areas = new Map<string, number>();
  for (const a of all) if (a.area) areas.set(a.area, 0);
  for (const a of without("area")) if (a.area) areas.set(a.area, areas.get(a.area)! + 1);
  return {
    groups,
    areas: [...areas].map(([name, n]) => ({ name, n })).filter((a) => a.n || a.name === p.area).sort((a, b) => a.name.localeCompare(b.name)),
    free: without("free").filter((a) => kindSet(a).has("is-free")).length,
    noChains: all.some((a) => kindSet(a).has("is-chain")) ? without("noChains").filter((a) => !kindSet(a).has("is-chain")).length : 0,
    website: without("website").filter((a) => a.site).length,
  };
}

/** Filters in the page's address, so going back from a place, or sharing the link, keeps them. */
export function picksToParams(p: Picks): string {
  const u = new URLSearchParams();
  if (p.section !== "all") u.set("filter", p.section);
  if (p.on.length) u.set("f", p.on.join(","));
  if (p.area) u.set("area", p.area);
  if (p.q.trim()) u.set("q", p.q.trim());
  const only = [p.free && "free", p.noChains && "nochains", p.website && "website"].filter(Boolean).join(",");
  if (only) u.set("only", only);
  if (p.within) u.set("km", String(p.within));
  return u.toString();
}
export function picksFromParams(u: URLSearchParams): Picks {
  const f = u.get("filter");
  const section = isSection(f) ? f : "all";
  const known = new Set(GROUPS[section].flatMap((g) => g.options.map((o) => `${g.id}.${o.id}`)));
  const only = (u.get("only") ?? "").split(",");
  return {
    ...NO_PICKS, section, q: (u.get("q") ?? "").slice(0, 80), on: (u.get("f") ?? "").split(",").filter((x) => known.has(x)), area: (u.get("area") ?? "").slice(0, 60),
    free: only.includes("free"), noChains: only.includes("nochains"), website: only.includes("website"),
    within: kmOf(u.get("km")),
  };
}
