// Brenden (Dec 2026): food should point people to new, niche and independent places, not
// advertise the chains everyone already knows (Harvey's, Tim Hortons, McDonald's...).
// One shared filter for every city: a place is "mainstream" if its data marks it as a chain,
// or its name matches a known chain or fast-food brand below.

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'`.!]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

// Matched at the start of a name ("Tim Hortons Dundas St" counts).
const PREFIX = [
  "a and w", "arbys", "applebees", "baskin robbins", "barburrito", "basil box", "bento sushi", "booster juice", "boston pizza", "bourbon st grill",
  "buffalo wild wings", "burger king", "burrito boyz", "cactus club", "chatime", "chesters", "chick fil a", "chipotle", "chucks roadhouse", "cinnabon",
  "coco fresh", "cobs bread", "coffee culture", "costco", "country style", "dairy queen", "dennys", "dominos", "dq grill", "earls", "east side marios",
  "edo japan", "fat bastard burrito", "firehouse subs", "five guys", "freshii", "gong cha", "ginos pizza", "halibut house", "harveys", "hero certified burgers",
  "ihop", "jack astors", "jersey mikes", "jimmy the greek", "joey", "kelseys", "kernels", "kfc", "kung fu tea", "lazeez", "little caesars", "macs sushi",
  "manchu wok", "marble slab", "mary browns", "mcdonalds", "menchies", "milestones", "montanas", "moxies", "mr pretzels", "mr sub", "mucho burrito",
  "nando s", "nandos", "nespresso", "new york fries", "nordstrom ebar", "olive garden", "orange julius", "osmows", "panago", "panda express", "papa johns",
  "paramount fine foods", "pita pit", "pizza hut", "pizza nova", "pizza pizza", "popeyes", "pur and simple", "qdoba", "quesada", "quiznos",
  "real fruit bubble tea", "red lobster", "sbarro", "second cup", "shoeless joes", "smokes poutinerie", "south street burger", "st hubert", "starbucks",
  "state and main", "subway", "sunset grill", "sushi shop", "swiss chalet", "taco bell", "tahinis", "thai express", "the keg", "the works", "tim hortons",
  "twistee treat", "villa madina", "wahlburgers", "wendys", "williams fresh cafe", "wild wing", "wingstop", "wimpys", "241 pizza",
  // Found by counting repeated names in both cities, Dec 23, 2026.
  "baton rouge", "bourbon street grill", "california thai", "crabby joes", "fox and fiddle", "la diperie", "noodlebox", "panera bread", "stacked pancake",
  "sugar marmalade", "the great canadian bagel", "timothys world coffee", "turtle jacks", "twice the deal", "wetzels pretzels", "wok box",
];
// Short or generic names that only count as the chain when they are the whole name.
const EXACT = new Set(["coco", "cora", "mandarin", "big orange", "wimpy", "the alley", "freshly squeezed", "keg"]);

const PREFIX_RE = new RegExp(`^(?:${PREFIX.map((p) => p.replace(/[^a-z0-9 ]/g, "")).join("|")})(?: |$)`);
const cache = new Map<string, boolean>();

export function isChainName(name: string): boolean {
  let hit = cache.get(name);
  if (hit === undefined) {
    const n = norm(name);
    hit = EXACT.has(n) || PREFIX_RE.test(n);
    cache.set(name, hit);
  }
  return hit;
}

/** True for chain and fast-food brand eateries, which we keep out of discovery. */
export function isMainstreamEatery(e: { chain?: boolean; name?: string; title?: string; tags?: string[] }): boolean {
  return !!e.chain || !!e.tags?.includes("chain") || isChainName(e.name ?? e.title ?? "");
}

// Cuisines everyone already knows. Independent spots in these still show, just after the
// more unusual ones.
export const EVERYDAY_CUISINES = new Set(["pizza", "burgers", "sandwiches & subs", "chicken & wings", "coffee", "canadian & american", "restaurant", "quick bite", "ice cream", "pub food", "breakfast & brunch", "drinks"]);

/** 0 for unusual or niche food, 1 for everyday food: sort ascending to put niche spots first. */
export const everydayRank = (cuisine: string) => (EVERYDAY_CUISINES.has(cuisine.toLowerCase()) ? 1 : 0);
