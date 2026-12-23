// "See more" on a post: extra notes, a recipe, and things to buy or links, kept in a sheet you pull up
// from a reel. Pure code, shared by the server and the browser.
import { cleanRecipe, line, listRows, type Recipe } from "./ownKinds";

export const MAX_MORE_ITEMS = 10;
export interface MoreRecipe { title: string; serves: number | null; time: string; ingredients: string[]; method: string[]; tips: string }
/** Something to buy, book or read. The link opens exactly as its author pasted it. */
export interface MoreItem { id: string; name: string; price: string; url: string | null; photo: string | null; /** Set when the photo was uploaded for this, so it can be cleaned up. */ photoPath?: string }
export interface More { title: string; notes: string; recipe: MoreRecipe | null; items: MoreItem[]; /** The author earns money from the links. Shown to everyone. */ earns: boolean }
export interface MoreStats { opens: number; taps: Record<string, number> }

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");

/** A normal, secure web address, or null. "shop.ca/book" becomes https://shop.ca/book. */
export function cleanLink(v: unknown): string | null {
  let s = line(v, 1000);
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && /^[^.]+(\.[^.]+)+$/.test(u.hostname) && !/^[\d.]+$/.test(u.hostname) && !u.username && !u.password ? u.toString() : null;
  } catch { return null; }
}
/** The site a link goes to, always shown beside it. */
export const siteOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** What a form sends, made safe to keep. null: there's nothing in it. */
export function cleanMore(input: unknown): More | null | { error: string } {
  const i = obj(input);
  let recipe: MoreRecipe | null = null;
  if (i.recipe) {
    const r = obj(i.recipe), title = line(r.title, 100);
    const d = cleanRecipe(r);
    if ("error" in d) return { error: `Recipe: ${d.error}` };
    if (title.length < 2) return { error: "Give the recipe a name." };
    recipe = { title, serves: d.serves, time: d.time, ingredients: d.ingredients, method: d.method, tips: d.tips };
  }
  const raw = Array.isArray(i.items) ? i.items.map(obj) : [];
  if (raw.length > MAX_MORE_ITEMS) return { error: `You can add up to ${MAX_MORE_ITEMS} products and links.` };
  const seen = new Set<string>();
  const items: MoreItem[] = [];
  for (const x of raw) {
    const name = line(x.name, 100), price = line(x.price, 40), photo = line(x.photo, 500) || null, pasted = line(x.url, 1000);
    if (!name && !price && !pasted && !photo) continue;
    if (!name) return { error: "Give every product or link a name." };
    const url = cleanLink(pasted);
    if (pasted && !url) return { error: `Check the link for ${name}. It should look like https://yourshop.ca/item` };
    let id = typeof x.id === "string" && /^[a-z0-9]{4,12}$/.test(x.id) ? x.id : "";
    while (!id || seen.has(id)) id = `i${Math.random().toString(36).slice(2, 10).padEnd(6, "0")}`;
    seen.add(id);
    items.push({ id, name, price, url, photo });
  }
  const more: More = { title: line(i.title, 60), notes: words(i.notes, 3000), recipe, items, earns: i.earns === true && items.some((x) => x.url) };
  return more.notes || recipe || items.length ? more : null;
}

/** Everything other people would read, for the word check. */
export const wordsInMore = (m: More) => [
  m.title, m.notes, ...(m.recipe ? [m.recipe.title, m.recipe.time, ...m.recipe.ingredients, ...m.recipe.method, m.recipe.tips] : []), ...m.items.flatMap((x) => [x.name, x.price]),
].filter(Boolean).join("\n");

/** A few words on the reel saying what's inside. */
export function teaserOf(m: More): string {
  if (m.title) return m.title;
  const n = m.items.length;
  const things = !n ? "" : m.items.every((x) => x.price && x.url) ? (n === 1 ? "where to buy it" : `${n} things to buy`) : n === 1 ? m.items[0].name : `${n} links and products`;
  if (m.recipe) return things ? `${m.recipe.title}, plus ${n === 1 ? "1 link" : things}` : m.recipe.title;
  return things ? things[0].toUpperCase() + things.slice(1) : "More about this";
}

// ---------- the form ----------
export interface ItemDraft { id: string; name: string; price: string; url: string; photo: string | null; /** What to show while editing. */ preview?: string }
export interface MoreDraft { title: string; notes: string; recipe: { title: string; serves: string; time: string; ingredients: string; method: string; tips: string } | null; items: ItemDraft[]; earns: boolean }
export const BLANK_MORE: MoreDraft = { title: "", notes: "", recipe: null, items: [], earns: false };
export const BLANK_RECIPE: NonNullable<MoreDraft["recipe"]> = { title: "", serves: "", time: "", ingredients: "", method: "", tips: "" };
export const blankItem = (): ItemDraft => ({ id: `i${Math.random().toString(36).slice(2, 10).padEnd(6, "0")}`, name: "", price: "", url: "", photo: null });
export const recipeDraft = (title: string, r: Pick<Recipe, "serves" | "time" | "ingredients" | "method" | "tips">) => ({ title, serves: String(r.serves ?? ""), time: r.time, ingredients: r.ingredients.join("\n"), method: r.method.join("\n"), tips: r.tips });
export const draftOf = (m: More): MoreDraft => ({
  title: m.title, notes: m.notes, earns: m.earns, recipe: m.recipe && recipeDraft(m.recipe.title, m.recipe),
  items: m.items.map((x) => ({ id: x.id, name: x.name, price: x.price, url: x.url ?? "", photo: x.photo, preview: x.photo ?? undefined })),
});
/** The form as the server wants it. */
export const inputOf = (d: MoreDraft) => ({
  ...d, items: d.items.map(({ preview: _p, ...x }) => x),
  recipe: d.recipe && { ...d.recipe, ingredients: listRows(d.recipe.ingredients), method: listRows(d.recipe.method, true) },
});
export const isBlank = (d: MoreDraft) => !d.notes.trim() && !d.recipe && !d.items.some((x) => x.name.trim() || x.url.trim());
