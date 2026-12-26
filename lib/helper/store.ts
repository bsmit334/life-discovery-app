// Keeps what the AI helper suggested, and saves or undoes it. A suggestion holds "ops": small steps that go through the
// same functions as a change made by hand, so the same checks, limits and privacy rules apply. Each step answers with
// the step that undoes it. Nothing here talks to an AI. Online the tables arrive with supabase/056_helper.sql.
import { addPiece, reachPiece, removePiece, updatePiece } from "../boardBlocks";
import { getBoardStyle, saveBoardStyle } from "../boardStyle";
import type { BoardStyle } from "../boardTheme";
import { reach, updateBoard } from "../boards";
import { db, newId, now } from "../db";
import { cityToday } from "../dates";
import { AppError, missingTable, notSwitchedOn } from "../errors";
import { addEntry, deleteEntry, readDiary, saveFoodSettings, updateEntry } from "../foodDiary";
import type { Entry } from "../foodKinds";
import { addOwnGuide, deleteOwnGuide, updateOwnGuide } from "../ownGuides";
import type { OwnKind } from "../ownKinds";
import type { PieceKind } from "../boardPieces";
import { same } from "./edits";
import type { Area, Change, Line, Status } from "./kinds";

type Fields = Record<string, unknown>;
export type Food = Omit<Entry, "id">;
export type Op =
  | { op: "piece"; id: string; data: unknown; base: string }
  | { op: "piece-new"; kind: PieceKind; data: unknown; boardId: string | null; section: string }
  | { op: "piece-gone"; id: string; base: string }
  | { op: "piece-move"; id: string; from: string; to: string }
  | { op: "save-move"; id: string; from: string; to: string }
  | { op: "style"; boardId: string | null; from: Fields; to: Fields }
  | { op: "own"; id: string; title: string; data: unknown; base: string }
  | { op: "own-new"; kind: OwnKind; title: string; data: unknown }
  | { op: "own-gone"; id: string; base: string }
  | { op: "food-new"; entry: Food }
  | { op: "food"; id: string; from: Food; to: Food }
  | { op: "food-gone"; id: string; from: Food }
  | { op: "goal"; from: number | null; to: number | null };

/** Stands for the id of whatever the step before it made. */
export const MADE = "made_by_the_step_before";
const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const iso = (v: unknown) => new Date(v as string).toISOString();
const moved = () => new AppError(409, "This changed since then, so it was left alone. Ask again and I'll work from the latest version.");

export async function lookOf(userId: string, boardId: string | null): Promise<BoardStyle> {
  if (!boardId) return (await getBoardStyle(userId)).style;
  const b = await reach(userId, boardId);
  if (b.role !== "owner") throw new AppError(403, "The helper only changes boards you made.");
  return b.style;
}
export async function ownGuideRow(userId: string, id: string) {
  const [r] = await (await db()).query("select * from own_guides where id = $1 and user_id = $2", [id, userId]);
  if (!r) throw new AppError(404, "That isn't one of yours any more.");
  return { kind: r.kind as OwnKind, title: r.title as string, data: parse(r.data) as Fields, shared: !!r.shared, updatedAt: iso(r.updated_at) };
}
/** Something on a board that this person made. What friends made stays theirs, even on a shared board. */
export async function ownPieceRow(userId: string, id: string) {
  const r = await reachPiece(userId, id);
  if (r.user_id !== userId) throw new AppError(403, "A friend made that one, so the helper leaves it alone.");
  return { kind: r.kind as PieceKind, data: parse(r.data) as Fields, boardId: (r.board_id ?? null) as string | null, section: r.section as string, shared: !!r.shared, updatedAt: iso(r.updated_at) };
}
export async function foodRow(userId: string, id: string): Promise<Food> {
  // Every column, so a detail added to the diary later is never lost by a change or an undo.
  const [r] = await (await db()).query("select to_jsonb(f) as f from food_entries f where id = $1 and user_id = $2", [id, userId]);
  if (!r) throw new AppError(404, "That isn't in your diary any more.");
  const { id: _i, user_id: _u, created_at: _c, ...rest } = parse(r.f) as Fields;
  return rest as Food;
}
export const pick = (s: BoardStyle, keys: string[]): Fields => Object.fromEntries(keys.map((k) => [k, s[k as keyof BoardStyle]]));

/** Does one step. Gives back what undoes it, and the id of anything it made. */
async function run(userId: string, o: Op): Promise<{ undo: Op; made?: string }> {
  switch (o.op) {
    case "piece": {
      const was = await ownPieceRow(userId, o.id);
      if (was.updatedAt !== o.base) throw moved();
      const p = await updatePiece(userId, o.id, { data: o.data, base: o.base });
      return { undo: { op: "piece", id: o.id, data: was.data, base: p.updatedAt } };
    }
    case "piece-new": {
      const p = await addPiece(userId, { kind: o.kind, data: o.data, boardId: o.boardId, section: o.section });
      return { undo: { op: "piece-gone", id: p.id, base: p.updatedAt }, made: p.id };
    }
    case "piece-gone": {
      const was = await ownPieceRow(userId, o.id);
      if (was.updatedAt !== o.base) throw moved();
      await removePiece(userId, o.id);
      return { undo: { op: "piece-new", kind: was.kind, data: was.data, boardId: was.boardId, section: was.section } };
    }
    case "piece-move": {
      if ((await ownPieceRow(userId, o.id)).section !== o.from) throw moved();
      await updatePiece(userId, o.id, { section: o.to });
      return { undo: { ...o, from: o.to, to: o.from } };
    }
    case "save-move": {
      const [r] = await (await db()).query("select theme from board_items where id = $1 and user_id = $2", [o.id, userId]);
      if (!r || r.theme !== o.from) throw moved();
      await (await import("../services")).updateBoardItem(userId, o.id, { theme: o.to });
      return { undo: { ...o, from: o.to, to: o.from } };
    }
    case "style": {
      const keys = Object.keys(o.to);
      if (!same(pick(await lookOf(userId, o.boardId), keys), o.from)) throw moved();
      if (o.boardId) await updateBoard(userId, o.boardId, { style: o.to, ...(typeof o.to.title === "string" ? { name: o.to.title } : {}) });
      else if (!(await saveBoardStyle(userId, o.to)).available) throw notSwitchedOn();
      return { undo: { ...o, from: pick(await lookOf(userId, o.boardId), keys), to: o.from } };
    }
    case "own": {
      const was = await ownGuideRow(userId, o.id);
      if (was.updatedAt !== o.base) throw moved();
      const g = await updateOwnGuide(userId, o.id, { title: o.title, data: o.data, shared: was.shared });
      return { undo: { op: "own", id: o.id, title: was.title, data: was.data, base: g.updatedAt } };
    }
    case "own-new": {
      const g = await addOwnGuide(userId, { kind: o.kind, title: o.title, data: o.data, shared: false });
      return { undo: { op: "own-gone", id: g.id, base: g.updatedAt }, made: g.id };
    }
    case "own-gone": {
      const was = await ownGuideRow(userId, o.id);
      if (was.updatedAt !== o.base) throw moved();
      await deleteOwnGuide(userId, o.id);
      return { undo: { op: "own-new", kind: was.kind, title: was.title, data: was.data } };
    }
    case "food-new": {
      const e = await addEntry(userId, { ...o.entry });
      return { undo: { op: "food-gone", id: e.id, from: await foodRow(userId, e.id) }, made: e.id };
    }
    case "food": {
      if (!same(await foodRow(userId, o.id), o.from)) throw moved();
      await updateEntry(userId, o.id, { ...o.to });
      return { undo: { ...o, from: await foodRow(userId, o.id), to: o.from } };
    }
    case "food-gone": {
      if (!same(await foodRow(userId, o.id), o.from)) throw moved();
      await deleteEntry(userId, o.id);
      return { undo: { op: "food-new", entry: o.from } };
    }
    case "goal": {
      const { settings } = await readDiary(userId, cityToday());
      if (!settings || settings.goal !== o.from) throw moved();
      await saveFoodSettings(userId, { ...settings, goal: o.to });
      return { undo: { ...o, from: o.to, to: o.from } };
    }
  }
}
/** Every step, or none: if one can't be done, the ones before it are put back. */
async function runAll(userId: string, ops: Op[]): Promise<Op[]> {
  const undo: Op[] = [];
  let made = "";
  try {
    for (const o of ops) {
      const r = await run(userId, made ? (JSON.parse(JSON.stringify(o).replaceAll(MADE, made)) as Op) : o);
      undo.unshift(r.undo);
      if (r.made) made = r.made;
    }
    return undo;
  } catch (e) {
    for (const o of undo) await run(userId, o).catch((x) => console.error("helper: couldn't put a step back", x));
    throw e;
  }
}

// ---------- suggestions ----------
const toChange = (r: Record<string, any>): Change => ({ id: r.id, status: r.status as Status, area: r.area as Area, title: r.title, lines: parse(r.lines) as Line[], note: r.note, href: r.href, at: iso(r.created_at) });
const guard = async <T>(fn: () => Promise<T>): Promise<T> => { try { return await fn(); } catch (e) { if (missingTable(e)) throw notSwitchedOn(); throw e; } };

export interface Suggestion { area: Area; /** What it changes, so a newer idea for the same thing takes its place. */ target: string | null; title: string; lines: Line[]; note?: string; href: string; ops: Op[] }
export async function suggest(userId: string, s: Suggestion): Promise<Change> {
  const d = await db();
  if (s.target) await d.query("update helper_changes set status = 'dropped' where user_id = $1 and target = $2 and status = 'waiting'", [userId, s.target]);
  const [r] = await d.query(
    "insert into helper_changes (id, user_id, area, target, title, lines, note, href, ops, created_at) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9::jsonb,$10) returning *",
    [newId("hc"), userId, s.area, s.target, s.title.slice(0, 140), JSON.stringify(s.lines), s.note ?? "", s.href, JSON.stringify(s.ops), now()],
  );
  return toChange(r);
}
export async function listChanges(userId: string, ids?: string[], limit = 20): Promise<Change[]> {
  return guard(async () => (await (await db()).query(
    `select * from helper_changes where user_id = $1 and status <> 'dropped' ${ids ? "and id = any($3)" : ""} order by created_at ${ids ? "" : "desc"} limit $2`, ids ? [userId, limit, ids] : [userId, limit],
  )).map(toChange));
}
export async function dropAll(userId: string, ids: string[]) {
  if (ids.length) await (await db()).query("update helper_changes set status = 'dropped' where user_id = $1 and id = any($2) and status = 'waiting'", [userId, ids]);
}
/** Save it, undo it, or say no to it. Whoever moves it out of its old status first does the work, so two taps save once. */
export async function decide(userId: string, id: string, what: unknown): Promise<Change> {
  return guard(async () => {
    const d = await db();
    if (what !== "save" && what !== "undo" && what !== "no") throw new AppError(400, "Pick save, undo or no.");
    const [from, during, done] = what === "save" ? ["waiting", "saving", "saved"] : what === "undo" ? ["saved", "saving", "undone"] : ["waiting", "dropped", "dropped"];
    const [r] = await d.query("update helper_changes set status = $4 where id = $1 and user_id = $2 and status = $3 returning *", [id, userId, from, during]);
    if (!r) {
      const [now_] = await d.query("select * from helper_changes where id = $1 and user_id = $2", [id, userId]);
      if (!now_) throw new AppError(404, "That suggestion isn't here any more.");
      if (now_.status === done) return toChange(now_);
      throw new AppError(409, "That was already taken care of.");
    }
    if (what === "no") return toChange(r);
    try {
      const back = await runAll(userId, parse(what === "save" ? r.ops : r.undo) as Op[]);
      const [saved] = await d.query("update helper_changes set status = $2, undo = $3::jsonb, saved_at = $4 where id = $1 returning *", [id, done, what === "save" ? JSON.stringify(back) : null, now()]);
      return toChange(saved);
    } catch (e) {
      await d.query("update helper_changes set status = $2 where id = $1", [id, from]);
      throw e;
    }
  });
}

// ---------- each person's switches ----------
export async function helperSettings(userId: string): Promise<{ ready: boolean; started: boolean; food: boolean }> {
  try {
    const [r] = await (await db()).query("select food from helper_settings where user_id = $1", [userId]);
    return { ready: true, started: !!r, food: !!r?.food };
  } catch (e) {
    if (missingTable(e)) return { ready: false, started: false, food: false };
    throw e;
  }
}
export async function saveHelperSettings(userId: string, i: { on?: unknown; food?: unknown }) {
  await guard(async () => {
    const d = await db();
    if (i.on === false) {
      await d.query("delete from helper_settings where user_id = $1", [userId]);
      await d.query("delete from helper_changes where user_id = $1", [userId]);
      return;
    }
    if (i.on === true) await d.query("insert into helper_settings (user_id) values ($1) on conflict do nothing", [userId]);
    if (typeof i.food === "boolean") {
      await d.query("update helper_settings set food = $2 where user_id = $1", [userId, i.food]);
      // Turning it off also forgets what it said about food.
      if (!i.food) await d.query("delete from helper_changes where user_id = $1 and area = 'food'", [userId]);
    }
  });
  return helperSettings(userId);
}

// ---------- what it costs ----------
/** This month so far, in millionths of a US dollar. */
export async function spentThisMonth(): Promise<number> {
  const [r] = await (await db()).query("select coalesce(sum(micros), 0)::float8 as n from helper_spend where day >= date_trunc('month', now() at time zone 'utc')::date");
  return Number(r.n);
}
export async function addSpend(micros: number) {
  await (await db()).query("insert into helper_spend (day, calls, micros) values ((now() at time zone 'utc')::date, 1, $1) on conflict (day) do update set calls = helper_spend.calls + 1, micros = helper_spend.micros + excluded.micros", [Math.ceil(micros)]);
}

/** Part of the daily clean-up: suggestions are kept 30 days, or a day if nobody answered. */
export async function clearOldChanges() {
  await (await db()).query("delete from helper_changes where created_at < now() - interval '30 days' or (status in ('waiting','dropped') and created_at < now() - interval '1 day')").catch((e) => { if (!missingTable(e)) throw e; });
}
export async function exportChanges(userId: string) {
  try { return (await (await db()).query("select * from helper_changes where user_id = $1 order by created_at", [userId])).map(toChange); } catch (e) { if (missingTable(e)) return []; throw e; }
}
