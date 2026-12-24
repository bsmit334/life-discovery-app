// Collections on a Life Board: any kind of list, with the details you choose. Books, films, outfits, gifts, plants.
// Pure code, shared by the server and the browser.
import { cleanLook, count, isDay, line, list, newId, obj, oneOf, photoRef, rows, text, webLink, type Look } from "./bookKinds";

export const FIELD_TYPES = { text: "Words", number: "Number", money: "Price", date: "Date", choice: "Pick from a list", tick: "Yes or no" } as const;
export type FieldType = keyof typeof FIELD_TYPES;
export interface Field { id: string; name: string; type: FieldType; options: string[] }
export type Value = string | number | boolean;
export interface Thing { id: string; title: string; photo: string | null; link: string | null; note: string; status: string | null; stars: number | null; values: Record<string, Value> }
export const VIEWS = { cards: "Photos", list: "List", groups: "By status", ranked: "Ranked" } as const;
export type View = keyof typeof VIEWS;
export const SORTS = { mine: "My order", new: "Newest", title: "A to Z", stars: "Best rated" } as const;
export type Sort = keyof typeof SORTS;
export interface Collection {
  title: string; about: string; look: Look;
  /** Where something can be up to: want to read, reading, finished. None unless they're wanted. */
  statuses: { id: string; name: string }[];
  fields: Field[]; stars: boolean; view: View; sort: Sort; items: Thing[];
}
export const MAX_FIELDS = 10, MAX_STATUSES = 6, MAX_THINGS = 400;

export const cleanValue = (f: Field, v: unknown): Value | null => {
  switch (f.type) {
    case "tick": return v === true ? true : null;
    case "number": case "money": return count(typeof v === "string" ? v.replace(/[$\s]|,(?=\d{3})/g, "") : v, 1e9);
    case "date": return isDay(v) ? v : null;
    // Kept even when it's no longer one of the choices, so changing the choices never empties what's filled in.
    case "choice": return line(v, 40) || null;
    default: return line(v, 200) || null;
  }
};
export function cleanCollection(input: unknown): Collection {
  const i = obj(input);
  const statuses = rows(i.statuses, MAX_STATUSES, (s, id) => { const name = line(s.name, 30); return name ? { id, name } : null; });
  const fields = rows(i.fields, MAX_FIELDS, (f, id): Field | null => { const name = line(f.name, 30); return name ? { id, name, type: oneOf(FIELD_TYPES, f.type, "text"), options: f.type === "choice" ? [...new Set(list(f.options).map((o) => line(o, 40)).filter(Boolean))].slice(0, 20) : [] } : null; });
  const view = oneOf(VIEWS, i.view, "cards");
  return {
    title: line(i.title, 60) || "My list", about: text(i.about, 1000), look: cleanLook(i.look), statuses, fields, stars: i.stars !== false, view: view === "groups" && !statuses.length ? "cards" : view, sort: oneOf(SORTS, i.sort, "mine"),
    items: rows(i.items, MAX_THINGS, (t, id): Thing | null => {
      const title = line(t.title, 120), vals = obj(t.values);
      return title ? {
        id, title, photo: photoRef(t.photo), link: webLink(t.link), note: text(t.note, 2000), status: statuses.some((s) => s.id === t.status) ? (t.status as string) : null, stars: count(t.stars, 5, 0) || null,
        values: Object.fromEntries(fields.flatMap((f) => { const v = Object.prototype.hasOwnProperty.call(vals, f.id) ? cleanValue(f, vals[f.id]) : null; return v === null ? [] : [[f.id, v]]; })),
      } : null;
    }),
  };
}
export const newThing = (title: string, p: Partial<Thing> = {}): Thing => ({ id: newId("t"), title, photo: null, link: null, note: "", status: null, stars: null, values: {}, ...p });

export function arranged(c: Collection, status: string | null = null, find = ""): Thing[] {
  const q = find.trim().toLowerCase();
  const xs = c.items.filter((t) => (!status || t.status === status) && (!q || `${t.title} ${t.note} ${Object.values(t.values).join(" ")}`.toLowerCase().includes(q)));
  if (c.view === "ranked" || c.sort === "mine") return xs;
  if (c.sort === "new") return [...xs].reverse();
  return [...xs].sort(c.sort === "title" ? (a, b) => a.title.localeCompare(b.title) : (a, b) => (b.stars ?? 0) - (a.stars ?? 0));
}
export function sayValue(f: Field, v: Value | undefined): string {
  if (v === undefined) return "";
  if (f.type === "tick") return f.name;
  if (f.type === "money") return `$${Number(v).toLocaleString("en-CA", { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  if (f.type === "number") return `${Number(v).toLocaleString("en-CA")} ${f.name.toLowerCase()}`;
  if (f.type === "date") return new Date(`${v}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return String(v);
}
/** What every price adds up to, for each price detail. */
export const totals = (c: Collection, items: Thing[]) => c.fields.filter((f) => f.type === "money").flatMap((f) => { const n = items.reduce((a, t) => a + (typeof t.values[f.id] === "number" ? Math.round((t.values[f.id] as number) * 100) : 0), 0) / 100; return n ? [{ name: f.name, total: sayValue(f, n) }] : []; });

type F = [name: string, type: FieldType, options?: string[]];
const kit = (id: string, label: string, hint: string, color: string | null, font: Look["font"], view: View, stars: boolean, statuses: string[], fields: F[]) => ({
  id, label, hint, collection: cleanCollection({ title: label, look: { color, font }, view, stars, statuses: statuses.map((name, n) => ({ id: `${id}s${n + 1}`, name })), fields: fields.map(([name, type, options], n) => ({ id: `${id}f${n + 1}`, name, type, options })) }),
});
/** Ready-made lists. Everything in them can be changed or taken out. */
export const COLLECTION_KITS = [
  kit("books", "Books", "To read, reading and finished", "#ece3d4", "serif", "cards", true, ["Want to read", "Reading", "Finished"], [["Author", "text"], ["Finished on", "date"]]),
  kit("watch", "Movies and shows", "What to watch, and who said to", "#1d2a44", "clean", "ranked", true, ["Want to watch", "Watching", "Seen"], [["Where", "choice", ["Netflix", "Crave", "Disney+", "Prime Video", "Apple TV", "Theatre"]], ["Who told me", "text"]]),
  kit("eats", "Places to eat", "Spots to try, ranked once you've been", "#f9d5db", "rounded", "groups", true, ["Want to try", "Been", "Going back"], [["What to order", "text"], ["Area", "text"]]),
  kit("wish", "Wish list", "Things you want, with prices added up", "#e2d8f5", "clean", "cards", false, ["Want", "Saving up", "Got it"], [["Price", "money"], ["Shop", "text"]]),
  kit("gifts", "Gift ideas", "For everyone, before you forget", "#f6e9a6", "hand", "groups", false, ["Idea", "Bought", "Given"], [["For", "text"], ["Price", "money"], ["Needed by", "date"]]),
  kit("outfits", "Outfits", "Looks you like and what's in them", "#fbfaf6", "clean", "cards", true, [], [["For", "choice", ["Everyday", "Work or school", "Going out", "Gym", "Dressed up"]], ["Pieces", "text"]]),
  kit("plants", "Plants", "What you have and how to keep it alive", "#dfeac0", "rounded", "cards", false, [], [["Light", "choice", ["Low", "Medium", "Bright"]], ["Water every", "text"], ["Last watered", "date"]]),
  kit("school", "School work", "Assignments and when they're due", "#cfe4f5", "clean", "groups", false, ["To do", "Working on it", "Handed in"], [["Course", "text"], ["Due", "date"], ["Worth %", "number"]]),
  kit("home", "Home projects", "Fixes and ideas for your place", "#ece3d4", "clean", "groups", false, ["Someday", "Doing", "Done"], [["Room", "choice", ["Bedroom", "Kitchen", "Bathroom", "Living room", "Outside"]], ["Cost", "money"]]),
  kit("care", "Skin and hair care", "What you use, when, and what works", "#f9d5db", "serif", "list", true, ["Using", "Want to try", "Didn't work"], [["When", "choice", ["Morning", "Night", "Both", "Weekly"]], ["Price", "money"], ["Opened", "date"]]),
  kit("blank", "Start from scratch", "Any list, with the details you pick", null, "clean", "list", false, [], []),
];
