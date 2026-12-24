// The server's side of workout plans, cookbooks and your own lists on a Life Board (lib/bookKinds.ts): which photos
// and recipes may go in one, and the recipes a cookbook opens. The books themselves are saved by lib/boardBlocks.ts.
import { isBlockedEitherWay } from "./blocks";
import { isBook, type BookKind } from "./bookKinds";
import type { Cookbook, Entry } from "./cookbookKinds";
import type { Collection } from "./collectionKinds";
import type { WorkoutPlan } from "./workoutKinds";
import { db } from "./db";
import { AppError, missingTable } from "./errors";
import { ALL_GUIDES, guideFor } from "./guides";
import { myGuides, sharedGuides } from "./ownGuides";
import { ownFacts, recipeFromGuide, type Recipe } from "./ownKinds";
import { kindOfPath, objectExists, ownsPath, publicUrl } from "./storage";

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
type Book = WorkoutPlan | Cookbook | Collection;
const parts = (b: Book): { photo: string | null }[] => ("entries" in b ? b.entries : "items" in b ? b.items : []);
const photosIn = (b: Book) => [b.look.cover, ...parts(b).map((x) => x.photo)].filter((x): x is string => !!x);

/** New photos have to be this person's own upload, a stock photo a recipe came with, or a video's picture. */
async function photo(userId: string, p: string | null, was: Set<string>, also?: string | null): Promise<string | null> {
  if (!p || was.has(p) || p === also) return p;
  if (/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?[\w=&.]*$/.test(p) || /^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/.test(p)) return p;
  const path = /u\/[a-z0-9_]+\/[a-f0-9]{24}\.\w+$/i.exec(p)?.[0] ?? "";
  if (!ownsPath(userId, path) || kindOfPath(path) !== "image" || (p !== path && p !== publicUrl(path)) || (p === path && !(await objectExists(path)))) throw new AppError(400, "That photo didn't upload. Try again.");
  return publicUrl(path);
}
type GuideRow = { id: string; user_id: string; title: string; data: unknown; shared: boolean; hidden_at: unknown };
const guideRows = async (ids: string[]) => new Map((ids.length ? ((await (await db()).query("select id, user_id, title, data, shared, hidden_at from own_guides where kind = 'recipe' and id = any($1)", [ids])) as unknown as GuideRow[]) : []).map((r) => [r.id, r]));

/** Checks a book before it's saved. userId is whoever made the change, who may be a friend it's shared with. */
export async function settleBook(userId: string, kind: string, book: Book, before: Book | null): Promise<Book> {
  if (!isBook(kind)) return book;
  const was = new Set(before ? photosIn(before) : []);
  const out = { ...book, look: { ...book.look, cover: await photo(userId, book.look.cover, was) } } as Book;
  if ("items" in out) return { ...out, items: await Promise.all(out.items.map(async (t) => ({ ...t, photo: await photo(userId, t.photo, was) }))) };
  if (!("entries" in out)) return out;
  // A recipe someone wrote can be put in by the person who wrote it, or by anyone while it's shared. Who put it in is
  // kept, so friends with the same cookbook can open it, and only it.
  const old = new Map((before && "entries" in before ? before.entries : []).map((e) => [e.id, e]));
  const same = (e: Entry) => { const o = old.get(e.id); return !!o?.ref && o.ref.type === e.ref?.type && o.ref.id === e.ref.id ? o : null; };
  const fresh = out.entries.filter((e) => e.ref?.type === "own" && (!same(e) || (e.photo && !was.has(e.photo)))).map((e) => e.ref!.id);
  const rows = await guideRows(fresh);
  const entries: Entry[] = [];
  for (const e of out.entries) {
    const o = same(e);
    if (e.ref?.type === "own") {
      const g = rows.get(e.ref.id);
      if (!o && (!g || (g.user_id !== userId && (!g.shared || g.hidden_at || (await isBlockedEitherWay(userId, g.user_id)))))) throw new AppError(400, `"${e.title}" isn't a recipe you can add. Write your own copy first.`);
      entries.push({ ...e, by: o ? o.by : g!.user_id === userId ? userId : null, photo: await photo(userId, e.photo, was, g ? (parse(g.data) as Recipe).photo : null) });
    } else {
      if (e.ref && !o && guideFor(e.ref.id)?.kind !== "recipe") throw new AppError(400, "That recipe isn't on Lively any more.");
      entries.push({ ...e, by: null, photo: await photo(userId, e.photo, was) });
    }
  }
  return { ...out, entries };
}

export interface OpenRecipe { title: string; data: Recipe; /** One of your own, so you can change it. */ mine: boolean; shared: boolean }
/** The recipes behind these entries. null for one that was deleted or isn't shared any more. row is the cookbook, already checked to be one this person can open. */
export async function openRecipes(userId: string, row: { user_id: string; board_id: string | null; kind: string; data: unknown }, ids: string[]): Promise<{ recipes: Record<string, OpenRecipe | null> }> {
  if (row.kind !== "cookbook") throw new AppError(404, "That cookbook isn't here any more.");
  const entries = (parse(row.data) as Cookbook).entries.filter((e) => ids.includes(e.id) && e.ref);
  const rows = await guideRows(entries.filter((e) => e.ref!.type === "own").map((e) => e.ref!.id));
  // Someone who left the board takes their unshared recipes with them.
  const on = new Set([row.user_id, ...(row.board_id ? (await (await db()).query("select user_id from life_board_members where board_id = $1 union select user_id from life_boards where id = $1", [row.board_id])).map((r) => r.user_id as string) : [])]);
  const recipes: Record<string, OpenRecipe | null> = {};
  for (const e of entries) {
    recipes[e.id] = null;
    if (e.ref!.type === "lively") {
      const g = guideFor(e.ref!.id);
      if (g?.kind === "recipe") recipes[e.id] = { ...recipeFromGuide(g), mine: false, shared: true };
      continue;
    }
    const g = rows.get(e.ref!.id);
    if (!g) continue;
    const mine = g.user_id === userId, given = e.by === g.user_id && on.has(g.user_id), open = g.shared && !g.hidden_at && !(await isBlockedEitherWay(userId, g.user_id));
    if (mine || given || open) recipes[e.id] = { title: g.title, data: parse(g.data) as Recipe, mine, shared: !!g.shared };
  }
  return { recipes };
}

export interface RecipePick { type: "own" | "lively"; id: string; title: string; photo: string | null; facts: string; by: string | null }
/** Recipes you can put in a cookbook: yours, Lively's, and ones members share. */
export async function recipePicks(userId: string): Promise<{ mine: RecipePick[]; lively: RecipePick[]; shared: RecipePick[] }> {
  const pick = (g: { id: string; title: string; data: Recipe; by: { username: string } }, by: boolean): RecipePick => ({ type: "own", id: g.id, title: g.title, photo: g.data.photo, facts: ownFacts(g.data).join(" · "), by: by ? g.by.username : null });
  const [mine, shared] = await Promise.all([myGuides(userId, "recipe"), sharedGuides(userId, "recipe", 40)]);
  return {
    mine: mine.guides.map((g) => pick(g, false)), shared: shared.map((g) => pick(g, true)),
    lively: ALL_GUIDES.filter((g) => g.kind === "recipe").map((g) => { const r = recipeFromGuide(g); return { type: "lively", id: g.id, title: g.title, photo: r.data.photo, facts: ownFacts(r.data).join(" · "), by: null }; }),
  };
}

/** Whether the database knows these kinds yet (supabase/052). */
export async function booksOn(): Promise<boolean> {
  try { await (await db()).query("select 1 from workout_logs limit 0"); return true; } catch (e) { if (missingTable(e)) return false; throw e; }
}
export type { BookKind };
