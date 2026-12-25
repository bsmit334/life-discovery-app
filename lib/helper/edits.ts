// Small edits to a workout plan, recipe, list and so on, each at a path like ["workouts","w1","moves","m3","rest"].
// Pure code. What comes out still goes through the same checks as an edit made by hand.
import { newId } from "../bookKinds";

export interface Edit { do: "set" | "add" | "remove" | "move"; path: string[]; value?: unknown; /** Where in a list, from 0. */ at?: number }
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
/** Never the helper's to change: photos, who wrote something, and links between things. Asking for them is refused. */
const HANDS_OFF = new Set(["id", "photo", "cover", "ref", "by", "ex", "basedOn", "shared", "__proto__", "constructor", "prototype"]);
export class EditError extends Error {}

/** Drops what isn't the helper's from something it wrote, and gives new rows an id. */
function own(v: unknown, inList = false): unknown {
  if (Array.isArray(v)) return v.map((x) => own(x, true));
  if (!isObj(v)) return v;
  const out: Obj = {};
  for (const [k, x] of Object.entries(v)) if (!HANDS_OFF.has(k)) out[k] = own(x);
  if (inList) out.id = typeof v.id === "string" && /^[a-z0-9]{1,20}$/i.test(v.id) ? v.id : newId("n");
  return out;
}
/** What was there, with the new words over it. Rows keep their photo and links when they keep their id. */
function over(old: unknown, next: unknown): unknown {
  if (Array.isArray(next)) {
    const by = new Map((Array.isArray(old) ? old : []).filter(isObj).filter((x) => typeof x.id === "string").map((x) => [x.id, x]));
    return next.map((x) => (isObj(x) && by.has(x.id) ? over(by.get(x.id), x) : own(x, true)));
  }
  if (!isObj(next)) return next;
  const out: Obj = isObj(old) ? { ...old } : {};
  for (const [k, x] of Object.entries(next)) if (!HANDS_OFF.has(k)) out[k] = over(out[k], x);
  return out;
}
const spot = (list: unknown[], key: string): number => {
  const byId = list.findIndex((x) => isObj(x) && x.id === key);
  return byId >= 0 ? byId : /^\d{1,4}$/.test(key) && Number(key) < list.length ? Number(key) : -1;
};
/** Something new, written from scratch. */
export const fresh = (v: unknown) => own(v);

export function applyEdits<T>(thing: T, edits: Edit[]): T {
  const root = structuredClone(thing) as unknown;
  for (const e of edits) {
    const where = e.path.join(" > ");
    if (!e.path.length) throw new EditError("Say which part to change.");
    if (e.path.some((k) => HANDS_OFF.has(k))) throw new EditError(`"${where}" can only be changed by hand.`);
    let at = root;
    for (const k of e.path.slice(0, -1)) {
      const next: unknown = Array.isArray(at) ? at[spot(at, k)] : isObj(at) && Object.hasOwn(at, k) ? at[k] : undefined;
      if (next === undefined || next === null) throw new EditError(`There's no "${k}" in "${where}".`);
      at = next;
    }
    const key = e.path[e.path.length - 1];
    if (Array.isArray(at)) {
      const n = spot(at, key);
      if (n < 0) throw new EditError(`There's no "${key}" in "${where}".`);
      if (e.do === "remove") at.splice(n, 1);
      else if (e.do === "move") at.splice(Math.max(0, e.at ?? 0), 0, ...at.splice(n, 1));
      else if (e.do === "add" && Array.isArray(at[n])) (at[n] as unknown[]).splice(e.at ?? (at[n] as unknown[]).length, 0, own(e.value, true));
      else if (e.do === "set") at[n] = over(at[n], e.value);
      else throw new EditError(`"${where}" isn't a list.`);
    } else if (isObj(at)) {
      // A list's own details (lib/collectionKinds.ts) are only there once they're filled in.
      if (!Object.hasOwn(at, key) && !(e.do === "set" && e.path[e.path.length - 2] === "values")) throw new EditError(`There's no "${key}" in "${where}".`);
      const cur = at[key];
      if (e.do === "add") {
        if (!Array.isArray(cur)) throw new EditError(`"${where}" isn't a list, so use set.`);
        cur.splice(e.at ?? cur.length, 0, own(e.value, true));
      } else if (e.do === "set") at[key] = over(cur, e.value);
      else if (e.do === "remove") at[key] = Array.isArray(cur) ? [] : typeof cur === "string" ? "" : null;
      else throw new EditError(`"${where}" can't be moved.`);
    } else throw new EditError(`There's nothing at "${where}".`);
  }
  return root as T;
}
/** The same thing, whatever order its parts were saved in. */
export function same(a: unknown, b: unknown): boolean {
  const flat = (v: unknown): unknown => (Array.isArray(v) ? v.map(flat) : isObj(v) ? Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, flat(v[k])]) : v);
  return JSON.stringify(flat(a)) === JSON.stringify(flat(b));
}
/** Without what's empty, so reading it costs less. */
export function brief(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(brief);
  if (!isObj(v)) return v;
  return Object.fromEntries(Object.entries(v).filter(([k, x]) => k !== "photo" && k !== "cover" && k !== "look" && x !== null && x !== "" && x !== false && !(Array.isArray(x) && !x.length)).map(([k, x]) => [k, brief(x)]));
}
