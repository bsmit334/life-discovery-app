// Cookbooks on a Life Board: chapters of recipes, a week of meals and a shopping list. Pure code, shared by the
// server and the browser. A recipe's own words live with your recipes (lib/ownGuides.ts) or in Lively's guides; the
// cookbook points at them and keeps what's yours: ratings, notes, and the days you made it.
import { cleanLook, count, isDay, line, list, newId, obj, okId, oneOf, photoRef, rows, text, webLink, type Look } from "./bookKinds";

export interface Entry {
  id: string; title: string; photo: string | null; chapter: string | null;
  /** The recipe it opens: one a member wrote, or one of Lively's. null: just a name, or a link. */
  ref: { type: "own" | "lively"; id: string } | null;
  /** Who put a recipe of their own in. Only the server sets it. */
  by: string | null;
  link: string | null; facts: string; note: string; tags: string[];
  stars: number | null; fave: boolean; made: string[];
}
export interface Meal { id: string; day: string; entry: string | null; text: string }
export interface ShopItem { id: string; text: string; done: boolean; aisle: Aisle }
export interface Cookbook {
  title: string; about: string; look: Look;
  chapters: { id: string; name: string }[];
  entries: Entry[]; meals: Meal[]; shop: ShopItem[];
  view: "cards" | "list";
}
export const AISLES = { produce: "Fruit and vegetables", meat: "Meat and fish", dairy: "Dairy and eggs", bakery: "Bakery", frozen: "Frozen", pantry: "Pantry", spice: "Spices and oils", home: "Not food", other: "Everything else" } as const;
export type Aisle = keyof typeof AISLES;
export const MAX_ENTRIES = 250, MAX_CHAPTERS = 30, MAX_SHOP = 300;

export function cleanCookbook(input: unknown): Cookbook {
  const i = obj(input);
  const chapters = rows(i.chapters, MAX_CHAPTERS, (c, id) => ({ id, name: line(c.name, 40) || "Chapter" }));
  const has = new Set(chapters.map((c) => c.id));
  const entries = rows(i.entries, MAX_ENTRIES, (e, id): Entry | null => {
    const title = line(e.title, 100), r = obj(e.ref);
    return title ? {
      id, title, photo: photoRef(e.photo), chapter: typeof e.chapter === "string" && has.has(e.chapter) ? e.chapter : null,
      ref: (r.type === "own" || r.type === "lively") && okId(r.id) ? { type: r.type, id: r.id } : null, by: okId(e.by) ? e.by : null,
      link: webLink(e.link), facts: line(e.facts, 80), note: text(e.note, 1500), tags: [...new Set(list(e.tags).map((t) => line(t, 24).toLowerCase()).filter(Boolean))].slice(0, 10),
      stars: count(e.stars, 5, 0) || null, fave: e.fave === true, made: [...new Set(list(e.made).filter(isDay))].sort().slice(-60),
    } : null;
  });
  const ids = new Set(entries.map((e) => e.id));
  return {
    title: line(i.title, 60) || "My cookbook", about: text(i.about, 1000), look: cleanLook(i.look), chapters, entries,
    meals: rows(i.meals, 400, (m, id): Meal | null => {
      const entry = typeof m.entry === "string" && ids.has(m.entry) ? m.entry : null, t = line(m.text, 100);
      return isDay(m.day) && (entry || t) ? { id, day: m.day, entry, text: entry ? "" : t } : null;
    }),
    shop: rows(i.shop, MAX_SHOP, (s, id): ShopItem | null => { const t = line(s.text, 160); return t ? { id, text: t, done: s.done === true, aisle: oneOf(AISLES, s.aisle, "other") } : null; }),
    view: i.view === "list" ? "list" : "cards",
  };
}
export const newEntry = (p: Partial<Entry> & { title: string }): Entry => ({ id: newId("e"), photo: null, chapter: null, ref: null, by: null, link: null, facts: "", note: "", tags: [], stars: null, fave: false, made: [], ...p });

const kit = (id: string, label: string, hint: string, color: string | null, font: Look["font"], chapters: string[]) => ({ id, label, hint, book: cleanCookbook({ title: label, look: { color, font }, chapters: chapters.map((name, n) => ({ id: `${id}${n + 1}`, name })) }) });
export const COOKBOOK_KITS = [
  kit("mine", "My cookbook", "Breakfast to dessert", "#f6e9a6", "serif", ["Breakfast", "Quick dinners", "Slow dinners", "Sides", "Sweet things"]),
  kit("family", "Family recipes", "The ones worth keeping, and who they came from", "#ece3d4", "hand", ["Mains", "Holidays", "Baking", "Sauces and pickles"]),
  kit("week", "Weeknight dinners", "Cheap, fast and hard to mess up", "#dfeac0", "clean", ["15 minutes", "One pan", "Freezer friendly"]),
  kit("party", "For having people over", "Snacks, mains and drinks", "#f9d5db", "rounded", ["Snacks", "Mains", "Dessert", "Drinks"]),
  kit("baking", "Baking book", "Bread, cookies and cakes", "#e2d8f5", "serif", ["Bread", "Cookies", "Cakes", "Pies"]),
  kit("blank", "Start from scratch", "An empty book with your own chapters", null, "clean", []),
];

// ---------- amounts ----------
const FRACTIONS: Record<string, number> = { "½": 1 / 2, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 1 / 4, "¾": 3 / 4, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8, "⅙": 1 / 6, "⅕": 1 / 5 };
const FR = Object.keys(FRACTIONS).join("");
const NUM = `(?:\\d+\\s*[${FR}]|[${FR}]|\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?)`;
const UNITS = "kg|g|mg|ml|l|litres?|liters?|tsp|teaspoons?|tbsp|tablespoons?|cups?|oz|ounces?|lbs?|pounds?|pinch(?:es)?|cloves?|cans?|tins?|slices?|handfuls?|bunch(?:es)?|sprigs?|sticks?|packs?|packets?|jars?|heads?";
export function readAmount(s: string): number {
  const t = s.trim();
  const mixed = new RegExp(`^(\\d+)\\s*([${FR}])$`).exec(t);
  if (mixed) return Number(mixed[1]) + FRACTIONS[mixed[2]];
  if (t in FRACTIONS) return FRACTIONS[t];
  const m = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m) return Number(m[1] ?? 0) + (Number(m[3]) ? Number(m[2]) / Number(m[3]) : 0);
  return Number(t.replace(",", "."));
}
/** 1.5 as "1 1/2" for spoons, cups and whole things, or a tidy number for grams and millilitres. */
export function sayAmount(n: number, unit = ""): string {
  if (/^(g|mg|ml)$/i.test(unit)) return String(n >= 100 ? Math.round(n / 5) * 5 : n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  if (/^(kg|l|litres?|liters?)$/i.test(unit)) return String(Math.round(n * 100) / 100);
  const whole = Math.floor(n + 0.02), left = n - whole;
  if (left < 0.06) return String(whole || Math.round(n * 100) / 100);
  if (n >= 20) return String(Math.round(n));
  const near = ([[1 / 8, "1/8"], [1 / 4, "1/4"], [1 / 3, "1/3"], [1 / 2, "1/2"], [2 / 3, "2/3"], [3 / 4, "3/4"], [7 / 8, "7/8"]] as const).reduce((a, b) => (Math.abs(b[0] - left) < Math.abs(a[0] - left) ? b : a));
  return Math.abs(near[0] - left) <= 0.07 ? (whole ? `${whole} ${near[1]}` : near[1]) : String(Math.round(n * 10) / 10);
}
/** "2 cups" but "1/2 cup". Short measures (g, tbsp) never change. */
const howMany = (unit: string, n: number) => {
  const one = unit.replace(/^(cup|clove|can|tin|slice|handful|sprig|stick|pack|packet|jar|head|teaspoon|tablespoon|ounce|pound|pinch|bunch)(?:es|s)$/i, "$1");
  if (!/^(?:cup|clove|can|tin|slice|handful|sprig|stick|pack|packet|jar|head|teaspoon|tablespoon|ounce|pound|pinch|bunch)$/i.test(one)) return unit;
  return n > 1.02 ? `${one}${/ch$/i.test(one) ? "es" : "s"}` : one;
};
/** "2 onions" and "1 onion", for the things people count. */
const COUNTED = "onion|egg|clove|carrot|lemon|lime|pepper|shallot|avocado|banana|apple|orange|cucumber|scallion|leek|stick|bun|tortilla|tomato|potato";
const agree = (s: string) => s.replace(new RegExp(`(^|[^\\w./–-])(${NUM})\\s+((?:[a-z-]+\\s+){0,2}?)(${COUNTED})(?:es|s)?\\b`, "gi"), (all, pre: string, n: string, mid: string, name: string) => {
  if (new RegExp(`\\b(?:${UNITS}|or|and|of)\\b`, "i").test(mid)) return all;
  return `${pre}${n} ${mid}${name}${readAmount(n) > 1.02 ? (/to$/i.test(name) ? "es" : "s") : ""}`;
});
/** One line of ingredients for more or fewer people. Sizes, percentages and anything in brackets stay as they are. */
export function scaleLine(s: string, k: number): string {
  if (k === 1) return s;
  const re = new RegExp(`(^|[^\\w.,/${FR}])(${NUM})(?:(\\s*(?:-|–|to)\\s*)(${NUM}))?(\\s*)(${UNITS})?(?![\\w%°])`, "gi");
  let first = true;
  return agree(s.split(/(\([^)]*\))/).map((part) => (part.startsWith("(") ? part : part.replace(re, (all, pre: string, a: string, to: string | undefined, b: string | undefined, gap: string, unit: string | undefined, at: number, whole: string) => {
    const after = whole.slice(at + all.length), start = first && /^[^A-Za-z]*$/.test(whole.slice(0, at)) && !!(part === whole);
    const opens = start || /(?::|,|;|\+|\bplus|\band|\bof)\s*$/i.test(whole.slice(0, at) + pre) || /^(?:about|around|roughly)?\s*$/i.test(whole.slice(0, at) + pre);
    // "2 x 400 g cans": more cans, not bigger ones. "2 cm piece", "20%" and "1-inch" are sizes too.
    if ((!unit && !opens) || /[x×]\s*$/i.test(whole.slice(0, at) + pre) || /^\s*(?:-\s*)?(?:cm|mm|inch(?:es)?|in\b|"|%|°|degrees)/i.test(after) || /^-[a-z]/i.test(after) || /^\s*each\s*(?:$|[,.;])/i.test(after)) return all;
    first = false;
    return `${pre}${sayAmount(readAmount(a) * k, unit)}${to && b ? `${to}${sayAmount(readAmount(b) * k, unit)}` : ""}${gap}${unit ? howMany(unit, readAmount(b ?? a) * k) : ""}`;
  }))).join(""));
}

// ---------- steps ----------
export interface StepTimer { label: string; secs: number }
/** "Simmer 20 minutes" as a timer. With a range, the shorter one, so you look before it's overdone. */
export function timersIn(step: string): StepTimer[] {
  const out: StepTimer[] = [];
  for (const m of step.matchAll(/(\d+(?:\.\d+)?|½)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?\s*(?:more\s+)?(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi)) {
    const n = m[1] === "½" ? 0.5 : Number(m[1]), k = /^s/i.test(m[2]) ? 1 : /^m/i.test(m[2]) ? 60 : 3600, secs = Math.round(n * k);
    if (secs >= 20 && secs <= 86400 && !out.some((t) => t.secs === secs)) out.push({ secs, label: `${m[1]} ${k === 1 ? "sec" : k === 60 ? "min" : n === 1 ? "hour" : "hours"}` });
  }
  return out.slice(0, 4);
}
const PLAIN = new Set("and the for with from into over your more until fresh dried ground large small medium thinly finely roughly sliced chopped diced grated minced peeled cooked cold warm hot plus extra taste serve about each room temperature optional split halved cut piece pieces good unsalted salted whole black white cups cup tbsp tsp gram grams can cans tin clove cloves slice slices handful pinch bunch sprig drained rinsed crushed softened melted boneless skinless".split(" "));
const words = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, " ").split(/[^a-zà-ÿ]+/).filter((w) => w.length > 2 && !PLAIN.has(w)).map((w) => w.replace(/(?:es|s)$/, (e) => (w.length - e.length >= 3 ? "" : e)));
/** The ingredients a step talks about, so nobody scrolls back up with flour on their hands. */
export function usedIn(step: string, ingredients: string[]): string[] {
  const inStep = new Set(words(step));
  return ingredients.filter((i) => words(i.split(",")[0].replace(/^[^:]{1,20}:\s*/, "")).some((w) => inStep.has(w))).slice(0, 8);
}

// ---------- shopping ----------
const SHELF: [Aisle, RegExp][] = [
  ["home", /foil|parchment|paper towel|napkin|soap|detergent|sponge|bin bag|garbage bag|toilet paper/],
  ["frozen", /frozen|ice cream|ice cubes/],
  ["spice", /\bsalt\b|black pepper|white pepper|paprika|cumin|cinnamon|turmeric|oregano|chil+i (?:powder|flakes)|curry powder|garlic powder|onion powder|nutmeg|cayenne|bay lea|garam|olive oil|vegetable oil|canola oil|sesame oil|neutral oil|\boil\b|dried (?:thyme|basil|rosemary|oregano|dill)|star anise|coriander seed|^\d+ (?:whole )?cloves$/],
  ["pantry", /broth|stock|canned|\bcans?\b|\btins?\b|coconut milk|peanut butter|tomato paste|passata|crushed tomato|soy sauce|fish sauce|vinegar|mustard|mayo|ketchup|honey|maple syrup|sugar|flour|baking|yeast|vanilla|cornstarch|rice|pasta|spaghetti|noodle|lentil|chickpea|beans?\b(?! sprout)|\btea\b|chia|tapioca|oats|quinoa|couscous|nuts?\b|almond|walnut|cashew|chocolate|cocoa|breadcrumb|panko|sauce|salsa|pickle|miso|tahini|sesame seed|raisin|gochujang|cracker/],
  ["meat", /chicken|beef|pork|bacon|sausage|turkey|lamb|\bham\b|steak|salmon|tuna|shrimp|prawn|fish|cod\b|tofu|tempeh|ground meat|mince\b|chorizo|sirloin/],
  ["dairy", /milk|cream|butter|cheese|cheddar|parmesan|mozzarella|feta|ricotta|yogh?urt|\beggs?\b/],
  ["bakery", /bread|\bbuns?\b|tortilla|pita|naan|baguette|bagel|rolls?\b|ciabatta/],
  ["produce", /onion|garlic|ginger|tomato|potato|carrot|celery|pepper|lettuce|spinach|kale|cabbage|broccoli|cauliflower|zucchini|cucumber|mushroom|avocado|lemon|lime|orange|apple|banana|berr|mango|grape|\bpears?\b|peach|herb|basil|cilantro|coriander|parsley|mint|thyme|rosemary|dill|chive|scallion|shallot|leek|corn|peas?\b|squash|pumpkin|eggplant|chil+i|jalape|salad|arugula|radish|beet|asparagus|sprouts|fruit|vegetable/],
];
export const aisleOf = (s: string): Aisle => SHELF.find(([, re]) => re.test(s.toLowerCase().replace(/\([^)]*\)/g, "").split(",")[0].trim()))?.[0] ?? "other";
const ONE: Record<string, string> = { tablespoon: "tbsp", teaspoon: "tsp", ounce: "oz", pound: "lb", litre: "l", liter: "l", tin: "can" };
const oneUnit = (u: string) => { const x = u.toLowerCase().replace(/(?:(ch)es|s)$/, "$1"); return ONE[x] ?? x; };
function part(s: string): { n: number; unit: string; name: string } | null {
  const m = new RegExp(`^(${NUM})(?!\\s*(?:-|–|to|x|×)\\s*\\d)\\s*(?:(${UNITS})\\b)?\\s*(?:of\\s+)?(.+)$`, "i").exec(s.trim());
  return m && !/^[-%°(]/.test(m[3]) ? { n: readAmount(m[1]), unit: oneUnit(m[2] ?? ""), name: m[3].trim() } : null;
}
const bare = (s: string) => s.toLowerCase().split(",")[0].replace(/\([^)]*\)/g, " ").replace(/[^a-zà-ÿ ]+/g, " ").replace(/\b(fresh|large|small|medium|whole|ripe)\b/g, " ").replace(/s\b/g, "").replace(/\s+/g, " ").trim();
// What to do with it at home doesn't matter in the shop.
const PREP = "(?:(?:finely|thinly|roughly|coarsely|freshly)\\s+)?(?:chopped|sliced|diced|minced|grated|peeled|crushed|softened|melted|halved|cubed|rinsed|drained|cut|torn|cold|divided|to taste|at room|for serving|to serve|optional|stems)";
const WATER = /^(?:[\d\s/.,½¼¾⅓⅔]*(?:cups?|ml|l|litres?|tbsp|tsp)?\s*)?(?:[a-z-]+ )?water$/i;
/** "3 tbsp butter, 1 onion (diced), 4 garlic cloves" is three things to buy, and so is "Pickles, salt, lime". */
function apart(raw: string): string[] {
  const s = line(raw, 300).replace(/^\s*[-•*]\s*/, "").replace(/^[A-Za-z][^:\d(]{1,24}:\s+/, "");
  if (/^[^,]*\beach\b/i.test(s)) return [s];
  if (/\d|[½⅓⅔¼¾⅛]/.test(s)) return s.split(new RegExp(`\\s*(?:[,;]|\\s\\+)\\s+(?=${NUM}\\s*(?!\\s*(?:cm|mm|inch|in\\b|"|%))[a-z])(?![^(]*\\))`, "i"));
  return s.split(/\s*[,;]\s+(?![^(]*\))/).filter((x, k) => !k || !new RegExp(`^${PREP}\\b(?!\\s+[a-z])`, "i").test(x)).map((x) => x.replace(/^./, (c) => c.toUpperCase()));
}
/** Adds lines to a shopping list. The same thing in the same measure is added together; water is left out. */
export function addToShop(shop: ShopItem[], lines: string[]): ShopItem[] {
  const out = [...shop], prep = new RegExp(`,\\s*${PREP}\\b.*$`, "i"), tidy = (s: string) => s.replace(/\([^)]*\)/g, " ").split(",")[0].replace(/\s+/g, " ").trim();
  for (const raw of lines.flatMap(apart)) {
    const s = line(raw, 160).replace(prep, "");
    if (!s || WATER.test(s.replace(/\([^)]*\)/g, "").trim())) continue;
    const p = part(s), at = out.findIndex((x) => { if (x.done) return false; const q = part(x.text); return p && q ? p.unit === q.unit && bare(p.name) === bare(q.name) : !p && !q && bare(x.text) === bare(s); });
    if (at < 0) { if (out.length < MAX_SHOP) out.push({ id: newId("s"), text: s, done: false, aisle: aisleOf(s) }); continue; }
    if (!p) continue;
    const q = part(out[at].text)!, n = p.n + q.n, unit = howMany(p.unit, n);
    out[at] = { ...out[at], text: line(agree(`${sayAmount(n, p.unit)}${unit ? ` ${unit}` : ""} ${tidy(q.name) || q.name}`), 160) };
  }
  return out;
}

// ---------- a whole recipe, pasted ----------
export interface Pasted { title: string; ingredients: string[]; method: string[]; time: string; serves: number | null }
const HEAD_IN = /^(?:the\s+)?ingredients?\b.{0,20}$/i, HEAD_DO = /^(?:the\s+)?(?:method|directions?|instructions?|steps?|preparation|how to make(?: it)?|to make)\b.{0,12}$/i, HEAD_END = /^(?:notes?|tips?|nutrition.*|storage|equipment)\s*:?$/i;
/** Splits a recipe copied from a message, a note or a page into its parts. Whatever it can't tell is a step. */
export function readRecipe(pasted: string): Pasted {
  const all = pasted.replace(/\r/g, "").split("\n").map((x) => x.replace(/^[\s▢☐□✓•*·–-]+/, "").replace(/^#+\s*/, "").replace(/\*\*/g, "").trim()).filter(Boolean);
  const out: Pasted = { title: "", ingredients: [], method: [], time: "", serves: null };
  let at: "top" | "in" | "do" | "end" = "top";
  const amount = new RegExp(`^(?:${NUM})\\s*(?:x|×|-|–|to\\b|(?:${UNITS})\\b|[a-z(])`, "i"), headed = all.some((x) => HEAD_IN.test(x) || HEAD_DO.test(x));
  for (const s of all) {
    const serves = /^(?:serves|servings|makes|yield)s?\s*:?\s*(\d{1,3})/i.exec(s), time = /^(?:total|cook(?:ing)?|prep|ready in)?\s*(?:time)?\s*:?\s*(\d.{0,20}(?:min|hour|hr)\w*)\s*$/i.exec(s);
    if (serves) { out.serves ??= Number(serves[1]); continue; }
    if (at !== "do" && time) { if (!out.time || /^total/i.test(s)) out.time = time[1]; continue; }
    if (HEAD_IN.test(s)) { at = "in"; continue; }
    if (HEAD_DO.test(s)) { at = "do"; continue; }
    if (HEAD_END.test(s)) { at = "end"; continue; }
    if (at === "end") continue;
    if (!out.title && at === "top" && !(amount.test(s) && !/^\d+[.)]/.test(s))) { out.title = s.replace(/:$/, "").slice(0, 100); continue; }
    const step = s.replace(/^(?:step\s*)?\d{1,2}\s*[.):]\s*/i, "");
    if (at === "in") out.ingredients.push(s.slice(0, 200));
    else if (at === "do") out.method.push(step.slice(0, 1000));
    else if (!headed && step === s && (amount.test(s) || (!out.method.length && s.length < 40 && !/[.!]$/.test(s)))) out.ingredients.push(s.slice(0, 200));
    else if (!headed) out.method.push(step.slice(0, 1000));
  }
  return { ...out, ingredients: out.ingredients.slice(0, 60), method: out.method.slice(0, 40) };
}
