// "Places for this" on an idea page: real spots in the city that help someone actually do it.
import { CITIES, type CityId } from "./cities";
import { km } from "./geo";
import { matchPlaces, spread } from "./nearby";
import { specificTags } from "./tags";
import { PHOTO_SPOTS } from "./guides/hobbies";
import { sportOf, type Program } from "./programs";
import type { Activity } from "./types";

// Recipe tag -> eatery cuisine, so a recipe can say "or try it at one of these".
const TAG_CUISINE: Record<string, string[]> = {
  burgers: ["Burgers"], mexican: ["Mexican & Latin"], tacos: ["Mexican & Latin"], indian: ["Indian"], curry: ["Indian"], pizza: ["Pizza"], italian: ["Italian", "Pizza"],
  korean: ["Korean"], thai: ["Thai"], vietnamese: ["Vietnamese"], chinese: ["Chinese"], dumplings: ["Chinese"], "middle-eastern": ["Middle Eastern"], chicken: ["Chicken & wings"],
  brunch: ["Breakfast & brunch"], breakfast: ["Breakfast & brunch"], "bubble-tea": ["Bubble tea"], bread: ["Bakery"], baking: ["Bakery"], noodles: ["Japanese & sushi", "Vietnamese", "Asian"],
};

export interface PlaceLink { id: string; title: string; sub: string; photo?: string; distance?: number; fit?: number; lat: number; lng: number }
/** `gear` is where to buy what the idea needs. `total` counts every match, for "see them all on the map". */
export interface Places { heading: string; places: PlaceLink[]; gear?: PlaceLink[]; total?: number }

/** How many places the page keeps ready, so "near me" can re-sort without asking the server. */
const POOL = 60;
const GEAR_POOL = 24;

// Curated places, then venues and shops, then places to eat.
const rank = (x: Activity) => (x.permission === "listing" && !/^(tor_(osm|eat|gym|cls|sty|spot)|spot)_/.test(x.id) ? 0 : x.placeKind === "eatery" ? 2 : 1);

const WEAK_TAGS = new Set(["winter", "summer", "fitness", "volunteer", "volunteering", "community", "water", "nature", "science", "class", "classes", "art", "sports", "hands-on", "night-out", "events", "beginner", "outdoors", "meet-people", "learning", "creative", "history", "music", "games", "food", "friends", "skills", "course", "useful"]);
// Ideas whose only tag match is a different activity (juggling and aerial are not theatre).
const NO_PLACES = new Set(["juggling-poi-and-flow-arts", "aerial-silks-and-circus-arts", "polymer-clay-jewellery", "rock-climbing-outdoors", "magic-tricks-and-card-magic", "act_010", "ldn_fcssc"]);
const RUN_TAGS = new Set(["running", "run", "parkrun", "trail", "trails", "jogging"]);
const TRAIN_KINDS = new Set(["Gym", "YMCA", "CrossFit gym", "Campus rec centre"]);
// Map data files arts centres and gymnastics clubs as "Rec centre": only fitness names count.
const trainsHere = (x: Activity) => !/gymnastic|creative|\barts?\b|figure skating|curling|swim club|dance|ballet|soccer|basketball|hockey|volleyball/i.test(x.title)
  && (TRAIN_KINDS.has(x.costText) || (/centre/i.test(x.costText) && /fitness|\bgym\b|athletic|wellness centre/i.test(x.title)));

/**
 * Where to do a training program: the sport's own courts, rinks, studios or trails in this city,
 * or a gym when the plan needs one. Teams to watch, shops and trips never count as a place to train.
 */
export function programPlaces(p: Program, all: Activity[], cityName: string, max = 24): Places | null {
  const real = all.filter((x) => x.lat != null && x.lng != null && !x.tags.includes("chain") && !/^gd_|^(tor_)?(idea|fest)_/.test(x.id));
  const venue = (x: Activity) => x.placeKind === "gym" || x.placeKind === "court" || x.category === "movement";
  const sport = sportOf(p.sport);
  const link = (x: Activity): PlaceLink => ({ id: x.id, title: x.title, sub: [x.costText, x.address].filter(Boolean).join(" · "), photo: x.media.site?.image ?? (x.media.mapTile ? undefined : x.media.url), lat: x.lat!, lng: x.lng! });
  // Strength work for a sport you do elsewhere happens in a gym.
  if (sport && p.id !== "strength-for-runners") {
    const hits = real.filter((x) => venue(x) && !NOT_TRAINING.test(`${x.title} ${x.costText}`) && !sport.not?.test(x.title) && !x.tags.includes("spectator")
      && (sport.kinds?.includes(x.costText) || sport.places.test(x.title) || x.tags.some((t) => sport.places.test(t))));
    // A place of exactly this kind first, then whatever only mentions the sport.
    const sure = (x: Activity) => Number(!!sport.kinds?.includes(x.costText)) * 2 + Number(sport.places.test(x.title)) - Number(/outdoor/i.test(x.title)) * 4;
    const seen = new Set<string>();
    const places = hits.sort((a, b) => sure(b) - sure(a)).filter((x) => !seen.has(x.title) && seen.add(x.title)).slice(0, max).map(link);
    if (places.length) return { heading: `${sport.label} spots in ${cityName}`, places };
  }
  if (p.kit[0] !== "gym") return null;
  const gyms = real.filter((x) => x.placeKind === "gym" && trainsHere(x)).slice(0, max).map(link);
  return gyms.length ? { heading: `Places to train in ${cityName}`, places: gyms } : null;
}
const NOT_TRAINING = /knights|majors|raptors|maple leafs|blue jays|\btfc\b|coliseum|stadium|\bshop\b|store|repair|supply|museum|hall of fame|axe|archery/i;

export function placesFor(a: Activity, all: Activity[], max = 8, cityName = "London"): Places | null {
  const real = all.filter((x) => x.id !== a.id && x.lat != null && x.lng != null);
  const link = (x: Activity, d?: number): PlaceLink => ({ id: x.id, title: x.title, sub: [x.costText, x.address].filter(Boolean).join(" · "), photo: x.media.site?.image ?? (x.media.mapTile ? undefined : x.media.url), distance: d, lat: x.lat!, lng: x.lng! });

  // Ideas, class guides and side hustles: the kinds of places chosen for each one.
  const matched = matchPlaces(a.id, all, CITIES[cityName.toLowerCase() as CityId]?.center ?? CITIES.london.center);
  if (matched) {
    const { gear, fit } = matched;
    const fitted = (x: Activity): PlaceLink => ({ ...link(x), fit: fit.get(x.id) });
    const main = matched.do.length ? matched.do : gear.length ? [] : matched.ask;
    if (!main.length && !gear.length) return null;
    const gearLinks = spread(gear).slice(0, GEAR_POOL).map(fitted);
    if (!main.length) return { heading: `Where to get supplies in ${cityName}`, places: gearLinks, total: gear.length };
    return {
      heading: matched.do.length ? `Places for this in ${cityName}` : `Good places to ask in ${cityName}`,
      places: spread(main).slice(0, POOL).map(fitted), gear: gearLinks.length ? gearLinks : undefined, total: main.length + gear.length,
    };
  }

  // Neighbourhood guides: hand-picked places first, then independent spots within a short walk.
  if (a.id.startsWith("tor_hood-") && a.lat != null && a.lng != null) {
    const near = real
      .map((x) => ({ x, d: km({ lat: a.lat!, lng: a.lng! }, { lat: x.lat!, lng: x.lng! }) }))
      .filter(({ x, d }) => d < 0.9 && !x.tags.includes("chain") && !x.id.startsWith("tor_hood-"))
      .sort((p, q) => rank(p.x) - rank(q.x) || p.d - q.d);
    const picks = [...near.filter(({ x }) => rank(x) < 2).slice(0, max), ...near.filter(({ x }) => rank(x) === 2).slice(0, Math.ceil(max / 2))];
    const places = picks.map(({ x, d }) => link(x, d));
    return places.length ? { heading: "In the neighbourhood", places } : null;
  }
  // Recipes: restaurants in the city that serve this kind of food.
  if (a.id.startsWith("gd_recipe-")) {
    const cuisines = new Set(a.tags.flatMap((t) => TAG_CUISINE[t] ?? []));
    if (!cuisines.size) return null;
    const wanted = [...cuisines].map((c) => c.toLowerCase());
    const places = real.filter((x) => x.placeKind === "eatery" && x.tags.includes("local") && wanted.some((c) => x.tags.includes(c))).slice(0, max).map((x) => link(x));
    return places.length ? { heading: "Don't feel like cooking? Try it here", places } : null;
  }
  // Class guides: the London studios that teach that style.
  if (a.id.startsWith("gd_class-")) {
    const styles = new Set(a.tags);
    const places = real.filter((x) => x.placeKind === "gym" && x.tags.includes("classes") && x.tags.some((t) => styles.has(t) && t !== "classes")).slice(0, max).map((x) => link(x));
    return places.length ? { heading: `Where to try it in ${cityName}`, places } : null;
  }
  // Passion guides: independent cafés, garden centres, photo spots.
  if (a.id === "gd_hobby-coffee-crawl") {
    const places = real.filter((x) => x.placeKind === "eatery" && x.tags.includes("coffee") && x.tags.includes("local")).slice(0, max).map((x) => link(x));
    return places.length ? { heading: `Independent cafés in ${cityName}`, places } : null;
  }
  if (a.id === "gd_hobby-houseplants") {
    const places = real.filter((x) => x.tags.includes("garden-centre")).slice(0, max).map((x) => link(x));
    return places.length ? { heading: "Where to find plants", places } : null;
  }
  if (a.id === "gd_hobby-photo-walk") {
    const byId = new Map(real.map((x) => [x.id, x]));
    const places = PHOTO_SPOTS.map((id) => byId.get(id)).filter((x): x is Activity => !!x).map((x) => link(x));
    return places.length ? { heading: "Stops on the walk", places } : null;
  }
  // Style guides: London thrift, vintage, boutique and menswear shops with a matching tag.
  if (a.id.startsWith("gd_style-")) {
    const want = new Set(a.tags.filter((t) => !["fashion", "style", "personal-style", "challenge", "capsule", "life-board", "budget"].includes(t)));
    const shops = real.filter((x) => x.placeKind === "shop" && x.tags.includes("fashion"));
    const match = shops.filter((x) => x.tags.some((t) => want.has(t))).sort((p, q) => Number(p.tags.includes("chain")) - Number(q.tags.includes("chain")));
    const places = (match.length ? match : shops.filter((x) => x.tags.includes("local"))).slice(0, max).map((x) => link(x));
    return places.length ? { heading: `Where to go in ${cityName}`, places } : null;
  }
  // Workouts: gyms, pools and rec centres.
  // At-home workouts need no place; mobility fits a yoga studio, group classes a class studio,
  // and the rest a real gym (not an arena, a youth club or a velodrome).
  if (a.id.startsWith("gd_workout-") && !a.tags.includes("outdoors")) {
    if (a.tags.includes("home")) return null;
    const fits = a.tags.includes("mobility") ? (x: Activity) => x.costText === "Yoga studio"
      : a.tags.includes("classes") ? (x: Activity) => x.tags.includes("classes") || x.costText === "Spin & pilates" || x.costText === "CrossFit gym"
      : trainsHere;
    const places = real.filter((x) => x.placeKind === "gym" && !x.tags.includes("chain") && fits(x)).slice(0, max).map((x) => link(x));
    return places.length ? { heading: a.tags.includes("mobility") ? `Yoga studios in ${cityName}` : `Places to train in ${cityName}`, places } : null;
  }
  // Running plans: trails, paths and parkruns, not every "fitness" place.
  if (a.id.startsWith("gd_workout-") && a.tags.includes("running")) {
    const places = real.filter((x) => x.tags.some((t) => RUN_TAGS.has(t)) && !/climb|boulder|swim|fish/i.test(x.title)).slice(0, max).map((x) => link(x));
    return places.length ? { heading: `Where to run in ${cityName}`, places } : null;
  }
  // Festivals are the place themselves; tag matches only found unrelated shops.
  if (a.id.startsWith("fest_") || a.id.startsWith("tor_fest_")) return null;
  // Anything with a location: what's nearby (food first for games and trips, then other ideas).
  if (a.lat != null && a.lng != null) {
    const near = real.map((x) => ({ x, d: km(a as { lat: number; lng: number }, x as { lat: number; lng: number }) })).filter(({ d }) => d <= 2.5).sort((p, q) => p.d - q.d);
    const food = near.filter(({ x }) => x.placeKind === "eatery" && x.tags.includes("local")).slice(0, 4);
    const other = near.filter(({ x }) => x.placeKind !== "eatery" && x.placeKind !== "gym").slice(0, max - food.length);
    const places = [...other, ...food].sort((p, q) => p.d - q.d).map(({ x, d }) => link(x, d));
    return places.length ? { heading: "Nearby", places } : null;
  }
  // Ideas without a place: real spots in the same category with matching tags.
  // Specific tags only: "outdoor" or "idea" put fishing spots on a bonsai page.
  // Broad themes ("winter", "volunteer", "science") linked ice fishing to skating rinks and
  // genealogy to a museum, so they don't count here.
  if (NO_PLACES.has(a.id.replace(/^(tor_)?idea_/, ""))) return null;
  const mine = specificTags(a.tags).filter((t) => !WEAK_TAGS.has(t));
  const mini = /mini/i.test(a.title);
  const tagged = real.filter((x) => x.category === a.category && x.placeKind !== "eatery" && x.placeKind !== "gym" && x.tags.some((t) => mine.includes(t))
    && (mini || x.costText !== "Mini golf"));
  const places = tagged.slice(0, max).map((x) => link(x));
  const heading = a.id.startsWith("gd_trip-") ? `Can't wait? Day trips from ${cityName}` : `Places for this in ${cityName}`;
  return places.length ? { heading, places } : null;
}
