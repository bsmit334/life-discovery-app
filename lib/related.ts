// "Places for this" on an idea page: real spots in the city that help someone actually do it.
import { km } from "./geo";
import { specificTags } from "./tags";
import { PHOTO_SPOTS } from "./guides/hobbies";
import type { Activity } from "./types";

// Recipe tag -> eatery cuisine, so a recipe can say "or try it at one of these".
const TAG_CUISINE: Record<string, string[]> = {
  burgers: ["Burgers"], mexican: ["Mexican & Latin"], tacos: ["Mexican & Latin"], indian: ["Indian"], curry: ["Indian"], pizza: ["Pizza"], italian: ["Italian", "Pizza"],
  korean: ["Korean"], thai: ["Thai"], vietnamese: ["Vietnamese"], chinese: ["Chinese"], dumplings: ["Chinese"], "middle-eastern": ["Middle Eastern"], chicken: ["Chicken & wings"],
  brunch: ["Breakfast & brunch"], breakfast: ["Breakfast & brunch"], "bubble-tea": ["Bubble tea"], bread: ["Bakery"], baking: ["Bakery"], noodles: ["Japanese & sushi", "Vietnamese", "Asian"],
};

export interface PlaceLink { id: string; title: string; sub: string; photo?: string; distance?: number }

// Curated places, then venues and shops, then places to eat.
const rank = (x: Activity) => (x.permission === "listing" && !/^tor_(osm|eat|gym|cls|sty)_/.test(x.id) ? 0 : x.placeKind === "eatery" ? 2 : 1);

export function placesFor(a: Activity, all: Activity[], max = 8, cityName = "London"): { heading: string; places: PlaceLink[] } | null {
  const real = all.filter((x) => x.id !== a.id && x.lat != null && x.lng != null);
  const link = (x: Activity, d?: number): PlaceLink => ({ id: x.id, title: x.title, sub: [x.costText, x.address].filter(Boolean).join(" · "), photo: x.media.url, distance: d });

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
  if (a.id.startsWith("gd_workout-") && !a.tags.includes("outdoors")) {
    const places = real.filter((x) => x.placeKind === "gym" || x.tags.includes("climbing") || x.tags.includes("bouldering")).slice(0, max).map((x) => link(x));
    return places.length ? { heading: `Places to train in ${cityName}`, places } : null;
  }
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
  const mine = specificTags(a.tags);
  const tagged = real.filter((x) => x.category === a.category && x.placeKind !== "eatery" && x.placeKind !== "gym" && x.tags.some((t) => mine.includes(t)));
  const places = tagged.slice(0, max).map((x) => link(x));
  const heading = a.id.startsWith("gd_trip-") ? `Can't wait? Day trips from ${cityName}` : `Where to do this in ${cityName}`;
  return places.length ? { heading, places } : null;
}
