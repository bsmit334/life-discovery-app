// What the AI helper can look at and suggest. It can only read this person's own things, and nothing here saves: each
// suggestion is checked, turned into before and after lines, and kept until they say yes (lib/helper/store.ts).
// Left out on purpose: journals, workouts already done, bookings (they hold codes), photos, anything a friend made,
// messages, and deleting. The food diary's tools aren't even offered unless the person turned that on.
import { cleanPiece, PIECE_KINDS, type PieceKind } from "../boardPieces";
import { listPieces } from "../boardBlocks";
import { listBoards } from "../boards";
import { BOARD_FONTS, BOARD_LAYOUTS, BOARD_LOOKS, BOARD_THEMES, CARD_COLORS, CARD_KINDS, cleanStyle, MAX_CARDS, newCardId, SECTION_PRESETS, sectionKey, THEME_MOODS, type BoardLookId, type BoardStyle } from "../boardTheme";
import { newEntry, type Cookbook } from "../cookbookKinds";
import { addDays, cityToday } from "../dates";
import { AppError } from "../errors";
import { diaryDay, readDiary } from "../foodDiary";
import { cleanEntry, cleanSettings, portionOf, MEALS } from "../foodKinds";
import { searchFoods } from "../foods";
import { myGuides } from "../ownGuides";
import { cleanProgram, cleanRecipe, line, ownFacts, ownHref } from "../ownKinds";
import { knowMove } from "../workoutKits";
import type { WorkoutPlan } from "../workoutKinds";
import { applyEdits, brief, EditError, fresh, same, type Edit } from "./edits";
import type { Area, Change, Line } from "./kinds";
import { compare, outline, type ThingKind, type Things } from "./outline";
import { foodRow, lookOf, MADE, ownGuideRow, ownPieceRow, pick, suggest, type Food, type Op } from "./store";

export interface Tool { name: string; description: string; input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] } }
/** One question being answered. */
export interface Turn {
  userId: string; food: boolean;
  /** Numbers the person typed, and numbers Lively worked out. Calories have to be one of these: the AI never makes one up. */
  said: Set<number>; worked: Set<number>;
  changes: Change[];
}
type In = Record<string, unknown>;

const PIECES = ["workout", "cookbook", "collection", "list", "note", "tracker"] as const;
const isThing = (k: string): k is (typeof PIECES)[number] => (PIECES as readonly string[]).includes(k);
const AREA: Record<ThingKind, Area> = { workout: "fitness", program: "fitness", recipe: "recipe", cookbook: "recipe", collection: "board", list: "board", note: "board", tracker: "board" };
const NAMES: Record<ThingKind, string> = { workout: "workout plan", program: "fitness plan", recipe: "recipe", cookbook: "cookbook", collection: "list", list: "checklist", note: "note", tracker: "progress goal" };
const MAX_READ = 40_000;
const obj = (v: unknown): In => (v && typeof v === "object" && !Array.isArray(v) ? (v as In) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const bad = (m: string) => new AppError(400, m);
export const numbersIn = (s: string) => new Set([...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ""))));

function checkNumbers(t: Turn, xs: unknown[]) {
  for (const x of xs) if (typeof x === "number" && !t.said.has(x) && !t.worked.has(x)) throw bad(`${x} isn't a number the person gave or work_out_food worked out. Never estimate calories or macros yourself: use work_out_food, ask, or leave it blank.`);
}

// ---------- plans, recipes, lists ----------
interface Loaded { id: string; kind: ThingKind; value: Things[ThingKind]; shared: boolean; href: string; op: (value: Things[ThingKind]) => Op }
const split = (v: Things[ThingKind]) => { const { title, ...data } = v as unknown as In & { title: string }; return { title, data }; };
async function load(userId: string, id: string): Promise<Loaded> {
  if (id.startsWith("own_")) {
    const g = await ownGuideRow(userId, id);
    return { id, kind: g.kind, value: { title: g.title, ...g.data } as Things["recipe"], shared: g.shared, href: ownHref({ id, kind: g.kind }), op: (v) => ({ op: "own", id, ...split(v), base: g.updatedAt }) };
  }
  const p = await ownPieceRow(userId, id);
  if (p.kind === "recipe" || p.kind === "program") return load(userId, String(p.data.guideId));
  if (!isThing(p.kind)) throw bad(`The helper doesn't open a ${PIECE_KINDS[p.kind].label.toLowerCase()}. It can only be changed by hand.`);
  return { id, kind: p.kind, value: p.data as unknown as Things["list"], shared: p.shared, href: pieceHref(p.boardId, p.section), op: (data) => ({ op: "piece", id, data, base: p.updatedAt }) };
}
const pieceHref = (board: string | null, section: string) => { const q = new URLSearchParams({ ...(board ? { b: board } : {}), ...(section ? { s: section } : {}) }).toString(); return `/board${q ? `?${q}` : ""}`; };
/** The same checks as saving it by hand. */
function clean(kind: ThingKind, v: unknown): Things[ThingKind] {
  const i = obj(v);
  if (kind === "recipe" || kind === "program") {
    const title = line(i.title, 100), d = kind === "recipe" ? cleanRecipe(i) : cleanProgram(i);
    if (title.length < 2) throw bad("Give it a title.");
    if ("error" in d) throw bad(d.error);
    return { title, ...d } as Things["recipe"];
  }
  if (kind === "workout") {
    // A move with a new name points at that move in Lively's guide, or at nothing.
    const ws = arr(i.workouts).map((w) => ({ ...obj(w), moves: arr(obj(w).moves).map((m) => { const x = obj(m), k = knowMove(str(x.name)); return { ...x, ex: k.ex, track: x.track ?? k.track }; }) }));
    return cleanWith("workout", { ...i, workouts: ws });
  }
  return cleanWith(kind, i);
}
function cleanWith(kind: (typeof PIECES)[number], i: In): Things[ThingKind] {
  const d = cleanPiece(kind, i);
  if ("error" in d) throw bad(String(d.error));
  return d as Things[ThingKind];
}
const rowsOf = (kind: ThingKind, v: Things[ThingKind]) => outline(kind as "list", v as Things["list"]);
const macros = (v: Things[ThingKind]) => ("nutrition" in v ? v.nutrition : null);

async function keep(t: Turn, s: Parameters<typeof suggest>[1]): Promise<string> {
  if (!s.lines.length) throw bad("That wouldn't change anything. Check the ids and values by opening it again.");
  if (t.changes.length >= 6) throw bad("That's enough suggestions for one answer. Tell the person what's left.");
  const c = await suggest(t.userId, s);
  if (s.target) t.changes = t.changes.filter((x) => x.href !== c.href || x.title !== c.title);
  t.changes.push(c);
  return `Suggested, waiting for the person to press Save. They see:\n${c.title}\n${c.lines.slice(0, 40).map((l) => `- ${l.label}: ${l.before ? `"${l.before}" -> ` : ""}${l.after ? `"${l.after}"` : "removed"}`).join("\n")}`;
}
const SHARED = "Friends who share this board see this change too.";

async function changeThing(t: Turn, i: In) {
  const x = await load(t.userId, str(i.id));
  const edits = arr(i.edits).slice(0, 60).map((e): Edit => {
    const o = obj(e), what = str(o.do);
    if (!["set", "add", "remove", "move"].includes(what)) throw bad('Each edit needs "do": set, add, remove or move.');
    return { do: what as Edit["do"], path: arr(o.path).map(String), value: o.value, at: typeof o.at === "number" ? Math.floor(o.at) : undefined };
  });
  let next: Things[ThingKind];
  const from = clean(x.kind, x.value);
  try { next = clean(x.kind, applyEdits(from, edits)); } catch (e) { if (e instanceof EditError) throw bad(e.message); throw e; }
  const was = macros(from), now = macros(next);
  if (now) checkNumbers(t, (Object.keys(now) as (keyof typeof now)[]).filter((k) => now[k] !== was?.[k]).map((k) => now[k]));
  return keep(t, {
    area: AREA[x.kind], target: x.id, title: `Change your ${NAMES[x.kind]} "${split(x.value).title || "Untitled"}"`, lines: compare(rowsOf(x.kind, from), rowsOf(x.kind, next)),
    note: x.shared ? (x.id.startsWith("own_") ? "You share this with other members, so they see the change too." : SHARED) : "", href: x.href, ops: [x.op(next)],
  });
}
async function makeThing(t: Turn, i: In) {
  const kind = str(i.kind) as ThingKind;
  if (!Object.hasOwn(NAMES, kind)) throw bad(`Pick a kind: ${Object.keys(NAMES).join(", ")}.`);
  const v = clean(kind, { ...obj(fresh(i.data)), title: i.title });
  const n = macros(v);
  if (n) checkNumbers(t, Object.values(n));
  const { title, data } = split(v);
  const lines = compare([], rowsOf(kind, v));
  if (kind === "recipe" || kind === "program") return keep(t, { area: AREA[kind], target: null, title: `New ${NAMES[kind]}: ${title}`, lines, note: "Only you will see it.", href: kind === "recipe" ? "/food?tab=cook" : "/gym", ops: [{ op: "own-new", kind, title, data }] });
  const board = str(i.board) || null, at = sectionIn(await lookOf(t.userId, board), str(i.section));
  return keep(t, { area: AREA[kind], target: null, title: `New ${NAMES[kind]}: ${title || "Untitled"}`, lines, href: pieceHref(board, at), ops: [{ op: "piece-new", kind, data: v, boardId: board, section: at }] });
}
async function addRecipe(t: Turn, i: In) {
  const c = await load(t.userId, str(i.cookbook));
  if (c.kind !== "cookbook") throw bad("That isn't a cookbook.");
  const before = c.value as Cookbook, chapter = str(i.chapter), ops: Op[] = [];
  const ch = chapter ? before.chapters.find((x) => x.id === chapter || x.name.toLowerCase() === chapter.toLowerCase()) : undefined;
  if (chapter && !ch) throw bad(`There's no chapter "${chapter}". It has: ${before.chapters.map((x) => x.name).join(", ") || "none"}.`);
  let id = str(i.recipe), title: string, facts: string, photo: string | null = null;
  const extra: Line[] = [];
  if (id) {
    const g = await ownGuideRow(t.userId, id);
    if (g.kind !== "recipe") throw bad("That isn't a recipe.");
    if (before.entries.some((e) => e.ref?.id === id)) throw bad("That recipe is already in this cookbook.");
    title = g.title; facts = ownFacts(g.data as unknown as Things["recipe"]).join(" · "); photo = (g.data.photo as string) ?? null;
  } else {
    const r = clean("recipe", { ...obj(fresh(i.new_recipe)) }) as Things["recipe"];
    checkNumbers(t, Object.values(r.nutrition));
    const s = split(r);
    ops.push({ op: "own-new", kind: "recipe", ...s });
    extra.push(...compare([], rowsOf("recipe", r)));
    id = MADE; title = r.title; facts = ownFacts(r).join(" · ");
  }
  const next: Cookbook = { ...before, entries: [...before.entries, newEntry({ title, facts, photo, chapter: ch?.id ?? null, ref: { type: "own", id } })] };
  return keep(t, { area: "recipe", target: c.id, title: `Add ${title} to "${before.title}"`, lines: [{ label: "Chapter", after: ch?.name ?? "No chapter" }, ...extra], note: c.shared ? "Friends who share this cookbook can open the recipe too." : "", href: c.href, ops: [...ops, c.op(next)] });
}

// ---------- boards ----------
const saves = async (userId: string, board: string | null) => {
  const [mine, on] = await Promise.all([import("../services").then((s) => s.listBoard(userId)), board ? listBoards(userId).then((l) => new Set(l.boards.find((b) => b.id === board)?.itemIds)) : null]);
  return mine.filter((x) => !on || on.has(x.id));
};
const sectionIn = (s: BoardStyle, name: string): string => {
  if (!name) return "";
  const k = s.sections.find((x) => x.key === sectionKey(name) || x.name.toLowerCase() === name.toLowerCase())?.key;
  if (!k) throw bad(`There's no section "${name}". It has: ${s.sections.map((x) => x.name).join(", ") || "none"}.`);
  return k;
};
const label = (p: { kind: PieceKind; data: unknown }) => { const d = obj(p.data); return str(d.title) || str(d.goal) || PIECE_KINDS[p.kind].label; };

async function lookAtBoards(t: Turn) {
  const { boards } = await listBoards(t.userId);
  const main = await lookOf(t.userId, null);
  return { boards: [{ board: "", name: main.title || "Life Board", main: true }, ...boards.filter((b) => b.role === "owner" && !b.style.album).map((b) => ({ board: b.id, name: b.name, who_sees_it: b.visibility }))] };
}
/** A board has no size limit, but reading all of a huge one would be slow and cost more. */
const MOST = 200;
async function lookAtBoard(t: Turn, i: In) {
  const board = str(i.board) || null, s = await lookOf(t.userId, board);
  const [{ pieces }, items] = await Promise.all([listPieces(t.userId, board), saves(t.userId, board)]);
  const mine = pieces.filter((p) => p.mine);
  return {
    name: s.title, line_under_it: s.tagline, colours: s.theme, layout: s.layout, writing: s.font,
    sections: s.sections.map((x) => ({ key: x.key, name: x.name, ...(x.parent ? { inside: x.parent } : {}) })),
    words: s.cards.filter((c) => c.text).map((c) => c.text),
    pieces: mine.slice(0, MOST).map((p) => ({ id: p.id, kind: p.kind, name: label(p), section: p.section, ...(s.off.includes(p.id) ? { off: true } : {}), can_open: isThing(p.kind) || p.kind === "recipe" || p.kind === "program" })),
    saves: items.slice(0, MOST).map((x) => ({ id: x.id, name: x.title, section: sectionKey(x.theme), ...(s.off.includes(x.id) ? { off: true } : {}) })),
    ...(mine.length > MOST || items.length > MOST ? { not_listed: `Only the first ${MOST} of each are here. There are ${mine.length} pieces and ${items.length} saves.` } : {}),
  };
}
async function changeBoard(t: Turn, i: In) {
  const board = str(i.board) || null, s = await lookOf(t.userId, board), patch: In = {}, lines: Line[] = [], moves: Op[] = [];
  const say = (l: string, before: string, after: string) => { if (before !== after) lines.push({ label: l, ...(before ? { before } : {}), ...(after ? { after } : {}) }); };
  if (str(i.name)) patch.title = str(i.name);
  if (typeof i.line_under_it === "string") patch.tagline = i.line_under_it;
  const look = str(i.look);
  if (look && !Object.hasOwn(BOARD_LOOKS, look)) throw bad(`Pick a look: ${Object.keys(BOARD_LOOKS).join(", ")}.`);
  if (look) { const l = BOARD_LOOKS[look as BoardLookId]; Object.assign(patch, { theme: l.theme, layout: l.layout, font: l.font }); }
  for (const [from, to, of] of [["colours", "theme", BOARD_THEMES], ["layout", "layout", BOARD_LAYOUTS], ["writing", "font", BOARD_FONTS]] as const) {
    const v = str(i[from]);
    if (v && !Object.hasOwn(of, v)) throw bad(`Pick ${from}: ${Object.keys(of).join(", ")}.`);
    if (v) patch[to] = v;
  }
  // Picking colours by hand clears colours of your own too (components/board/Colours.tsx).
  if (patch.theme) Object.assign(patch, { bgColor: null, inkColor: null, accentColor: null, paperColor: null });
  let sections = s.sections;
  for (const r of arr(i.rename_sections).map(obj)) { const k = sectionIn(s, str(r.section)); const name = line(r.name, 40); if (name) { say("Section name", sections.find((x) => x.key === k)!.name, name); sections = sections.map((x) => (x.key === k ? { ...x, name } : x)); } }
  for (const a of arr(i.add_sections)) {
    const name = line(a, 40), key = SECTION_PRESETS.find((x) => x.name.toLowerCase() === name.toLowerCase())?.key ?? sectionKey(name);
    if (!key || sections.some((x) => x.key === key)) continue;
    sections = [...sections, { key, name, theme: null, layout: null, cover: null, parent: null }];
    lines.push({ label: "New section", after: name });
  }
  if (sections !== s.sections) { patch.sections = sections; if (s.flat.length) patch.flat = s.flat.filter((k) => !sections.some((x) => x.key === k)); }
  const words = arr(i.add_words).map(obj).filter((w) => str(w.text)).slice(0, 10);
  const next = { ...s, sections };
  if (words.length) {
    if (s.cards.length + words.length > MAX_CARDS) throw bad("There's no room for more words on this board.");
    patch.cards = [...s.cards, ...words.map((w) => ({ id: newCardId(), kind: ["quote", "label", "big", "hand", "statement", "sticky"].includes(str(w.style)) ? w.style : "quote", text: str(w.text), color: CARD_COLORS[0], photo: null, section: sectionIn(next, str(w.section)) || null }))];
  }
  const hide = arr(i.take_off).map(String), show = arr(i.put_back).map(String), move = arr(i.move).map(obj);
  if (hide.length || show.length || move.length) {
    const [{ pieces }, items] = await Promise.all([listPieces(t.userId, board), saves(t.userId, board)]);
    const mine = new Map<string, { name: string; section: string; save: boolean }>([...pieces.filter((p) => p.mine).map((p) => [p.id, { name: label(p), section: p.section, save: false }] as const), ...items.map((x) => [x.id, { name: x.title, section: x.theme, save: true }] as const)]);
    const get = (id: string) => { const x = mine.get(id); if (!x) throw bad(`There's nothing with the id "${id}" on this board that the helper can move.`); return x; };
    const named = (k: string) => next.sections.find((x) => x.key === sectionKey(k))?.name ?? (k || "The board itself");
    for (const m of move) {
      const x = get(str(m.id)), to = sectionIn(next, str(m.section));
      if (x.save && !to) throw bad("A save has to go in a section.");
      if (sectionKey(x.section) === to) continue;
      moves.push({ op: x.save ? "save-move" : "piece-move", id: str(m.id), from: x.section, to });
      lines.push({ label: x.name, before: named(x.section), after: named(to) });
    }
    if (hide.length || show.length) {
      for (const id of hide) if (!s.off.includes(id)) lines.push({ label: get(id).name, before: "On the board", after: "Off the board, not deleted" });
      for (const id of show) if (s.off.some((x) => x === id || x.endsWith(`.${id}`))) lines.push({ label: get(id).name, before: "Off the board", after: "Back on the board" });
      patch.off = [...new Set([...s.off.filter((x) => !show.some((id) => x === id || x.endsWith(`.${id}`))), ...hide])];
    }
  }
  const to = cleanStyle(patch, s), keys = Object.keys(patch).filter((k) => !same(to[k as keyof BoardStyle], s[k as keyof BoardStyle]));
  const has = (k: string) => keys.includes(k);
  if (has("title")) say("Name", s.title, to.title);
  if (has("tagline")) say("Line under the name", s.tagline, to.tagline);
  if (has("theme")) say("Colours", BOARD_THEMES[s.theme].label, BOARD_THEMES[to.theme].label);
  if (["bgColor", "inkColor", "accentColor", "paperColor"].some(has)) lines.push({ label: "Colours you picked yourself", before: "Used", after: "Cleared" });
  if (has("layout")) say("Layout", BOARD_LAYOUTS[s.layout].label, BOARD_LAYOUTS[to.layout].label);
  if (has("font")) say("Writing", BOARD_FONTS[s.font].label, BOARD_FONTS[to.font].label);
  if (has("cards")) for (const c of to.cards.slice(s.cards.length)) lines.push({ label: CARD_KINDS[c.kind].label, after: c.text });
  const { boards } = board ? await listBoards(t.userId) : { boards: [] }, b = boards.find((x) => x.id === board);
  return keep(t, {
    area: "board", target: board ?? "board", title: `Change ${s.title ? `"${s.title}"` : "your Life Board"}`, lines, href: pieceHref(board, ""),
    note: b && (b.editors.length || b.visibility !== "private") ? "Other people can see this board, so they see the change too." : "",
    // The new sections come first, so what moves has somewhere to go.
    ops: [...(keys.length ? [{ op: "style", boardId: board, from: pick(s, keys), to: pick(to, keys) } as Op] : []), ...moves],
  });
}

// ---------- food ----------
async function workOut(t: Turn, i: In) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 }, serves = Number(i.serves) > 0 ? Number(i.serves) : 1;
  const items = arr(i.items).slice(0, 40).map(obj).map((x) => {
    const q = str(x.food), found = searchFoods(q, 5), f = found.find((y) => y.name === q) ?? found[0], grams = Number(x.grams);
    if (!f) return { food: q, error: "Not in the food list. Try a simpler name, or leave its numbers blank and say so." };
    if (!(grams > 0 && grams <= 20_000)) return { food: f.name, portions: f.portions, others: found.filter((y) => y !== f).map((y) => y.name) };
    const n = portionOf(f, grams);
    for (const k of ["kcal", "protein", "carbs", "fat"] as const) { total[k] += n[k]; t.worked.add(n[k]); }
    return { food: f.name, grams, ...n, others: found.filter((y) => y !== f).map((y) => y.name) };
  });
  const one = (k: number) => ({ kcal: Math.round(total.kcal / k), protein: Math.round((total.protein / k) * 10) / 10, carbs: Math.round((total.carbs / k) * 10) / 10, fat: Math.round((total.fat / k) * 10) / 10 });
  const all = one(1), each = one(serves);
  for (const n of [...Object.values(all), ...Object.values(each)]) t.worked.add(n);
  return { items, total: all, per_serving: each, from: "USDA Standard Reference" };
}
async function lookAtFood(t: Turn, i: In) {
  const d = await readDiary(t.userId, diaryDay(i.day));
  const n = d.settings?.numbers !== false;
  return { day: d.day, started: !!d.settings, counts_calories: n, ...(n ? { goal: d.settings?.goal ?? null } : {}), entries: d.entries.map(({ kcal, protein, carbs, fat, day: _d, ...e }) => (n ? { ...e, kcal, protein, carbs, fat } : e)) };
}
const MEAL = Object.fromEntries(MEALS.map((m) => [m.id, m.label])) as Record<string, string>;
const eaten = (e: Food, n: boolean) => [e.amount, n && e.kcal !== null && `${e.kcal} calories`, n && e.protein !== null && `${e.protein} g protein`, n && e.carbs !== null && `${e.carbs} g carbs`, n && e.fat !== null && `${e.fat} g fat`].filter(Boolean).join(", ") || "Just the food";
async function changeFood(t: Turn, i: In) {
  const today = cityToday(), day = str(i.day) || today;
  if (diaryDay(day) !== day || day > addDays(today, 1)) throw bad("Pick a day up to today, like 2026-12-25.");
  const { settings } = await readDiary(t.userId, day);
  if (!settings) throw bad("They haven't started their food diary. They can start it at /food/diary.");
  const n = settings.numbers, lines: Line[] = [], ops: Op[] = [];
  const read = (x: In, was?: Food): Food => {
    const mix = { ...(was ?? { amount: "", kcal: null, protein: null, carbs: null, fat: null }), ...Object.fromEntries(["meal", "name", "amount", ...(n ? ["kcal", "protein", "carbs", "fat"] : [])].filter((k) => x[k] !== undefined).map((k) => [k, x[k]])) } as In;
    const e = cleanEntry(mix);
    if ("error" in e) throw bad(e.error);
    checkNumbers(t, (["kcal", "protein", "carbs", "fat"] as const).filter((k) => e[k] !== (was?.[k] ?? null)).map((k) => e[k]));
    return { ...(was ?? {}), ...e, day: was?.day ?? day };
  };
  for (const x of arr(i.add).slice(0, 20).map(obj)) { const e = read(x); ops.push({ op: "food-new", entry: e }); lines.push({ label: `${MEAL[e.meal]}: ${e.name}`, after: eaten(e, n) }); }
  for (const x of arr(i.change).slice(0, 20).map(obj)) {
    const was = await foodRow(t.userId, str(x.id)), to = read(x, was);
    if (same(was, to)) continue;
    ops.push({ op: "food", id: str(x.id), from: was, to });
    lines.push({ label: was.name, before: `${MEAL[was.meal]}: ${was.name}, ${eaten(was, n)}`, after: `${MEAL[to.meal]}: ${to.name}, ${eaten(to, n)}` });
  }
  for (const id of arr(i.remove).slice(0, 20).map(String)) { const was = await foodRow(t.userId, id); ops.push({ op: "food-gone", id, from: was }); lines.push({ label: `${MEAL[was.meal]}: ${was.name}`, before: eaten(was, n) }); }
  return keep(t, { area: "food", target: null, title: day === today ? "Your food diary, today" : `Your food diary, ${day}`, lines, href: `/food/diary?day=${day}`, ops });
}
async function setGoal(t: Turn, i: In) {
  const { settings } = await readDiary(t.userId, cityToday());
  if (!settings) throw bad("They haven't started their food diary. They can start it at /food/diary.");
  if (!settings.numbers) throw bad("They turned calorie numbers off in their diary. Leave them off.");
  const to = i.goal === null ? null : Number(i.goal);
  // The person's own number only, never one the AI came up with or worked out.
  if (to !== null && !t.said.has(to)) throw bad("Only the person can choose this number. Don't suggest one. Ask what they'd like it to be.");
  const s = cleanSettings({ ...settings, goal: to });
  if ("error" in s) throw bad(s.error);
  return keep(t, { area: "food", target: "goal", title: "Your daily calorie number", lines: compare([["Calories a day", settings.goal === null ? "" : String(settings.goal)]], [["Calories a day", s.goal === null ? "" : String(s.goal)]]), href: "/food/diary", ops: [{ op: "goal", from: settings.goal, to: s.goal }] });
}

// ---------- the list the AI is given ----------
const S = { type: "string" }, N = { type: "number" }, L = (items: unknown) => ({ type: "array", items });
const one = (of: object) => ({ type: "string", enum: Object.keys(of) });
const tool = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []): Tool => ({ name, description, input_schema: { type: "object", properties, required } });
const RECIPE = { type: "object", properties: { title: S, about: S, serves: N, time: S, ingredients: L(S), method: L(S), tips: S, link: S, nutrition: { type: "object", description: "Per serving, from work_out_food or the person. Leave out if unknown.", properties: { kcal: N, protein: N, carbs: N, fat: N } } }, required: ["title", "ingredients", "method"] };
const ANY = [
  tool("look_at_boards", "Lists the person's boards. Their main Life Board has an empty id."),
  tool("look_at_board", "What's on one board: its look, sections, plan pieces (workout plans, cookbooks, lists, notes, goals) and saves, with ids.", { board: { ...S, description: "The board's id, or empty for the main Life Board." } }),
  tool("look_at_recipes_and_plans", "The recipes and fitness plans the person wrote, with ids starting own_. Workout plans that live on a board are in look_at_board instead."),
  tool("open_thing", "Everything in one workout plan, cookbook, list, note, progress goal, recipe or fitness plan. Empty parts are left out. Always open something before changing it.", { id: S }, ["id"]),
  tool("change_thing", 'Suggests changes to something you opened. Put every change to it in one call: calling again for the same thing replaces the earlier suggestion. Each edit has a path of keys and row ids, such as ["workouts","w1","moves","m3","rest"] or ["items"]. do: "set" a value, "add" a row to a list (at = position from 0), "remove" a row or empty a field, "move" a row to position at. Rows keep their id. In a workout plan, days is a list of 7 (Monday first) of workout ids.', { id: S, edits: L({ type: "object", properties: { do: { type: "string", enum: ["set", "add", "remove", "move"] }, path: L(S), value: {}, at: N }, required: ["do", "path"] }) }, ["id", "edits"]),
  tool("make_thing", `Suggests something new. data by kind:
workout: {about, by:"days"|"order", days:[7 lists of workout ids, Monday first], weeks, unit:"lb"|"kg", workouts:[{id, name, note, moves:[{name, sets:[{type:"normal"|"warm"|"drop"|"max", reps:"8-12", weight, secs, dist}], rest:seconds, note}]}]}
cookbook: {about, chapters:[{id,name}]}, then add recipes with add_recipe_to_cookbook
collection (any kind of list with details): {about, statuses:[{id,name}], fields:[{id,name,type:"text"|"number"|"money"|"date"|"choice"|"tick",options}], items:[{title, note, status, stars, values:{fieldId:value}}]}
list (checklist): {items:[{text, done}]}
note: {text}
tracker (progress goal): {unit, start, goal, log:[{at:"YYYY-MM-DD", value}]}
recipe: ${Object.keys(RECIPE.properties).filter((k) => k !== "title").join(", ")} (ingredients and method are lists of text)
program (fitness plan by the week): {about, weeks, sessions:[{id, name, time, moves:[{name, sets, rest, note}]}], pattern:[[{session:id} or {title, detail}]]} with one week in pattern if every week is the same.
board and section only apply to things that live on a board (not recipe or program).`, { kind: one(NAMES), title: S, data: { type: "object" }, board: S, section: S }, ["kind", "title", "data"]),
  tool("add_recipe_to_cookbook", "Suggests putting a recipe in a cookbook: one of theirs by id, or a new one, which is also saved with their recipes.", { cookbook: S, recipe: { ...S, description: "An own_ id. Leave out for a new one." }, new_recipe: RECIPE, chapter: S }, ["cookbook"]),
  tool("change_board", "Suggests changes to how a board looks and what goes where. Put every change to one board in one call. Nothing is deleted: take_off only hides something from the board. A section can be named by its name or key, including one added in the same call.", {
    board: { ...S, description: "The board's id, or empty for the main Life Board." }, name: S, line_under_it: S, look: { ...one(BOARD_LOOKS), description: "Sets colours, layout and writing together." }, colours: { ...one(BOARD_THEMES), description: Object.values(THEME_MOODS).map((m) => `${m.label}: ${m.themes.join(", ")}`).join(". ") }, layout: one(BOARD_LAYOUTS), writing: one(BOARD_FONTS),
    add_sections: L(S), rename_sections: L({ type: "object", properties: { section: S, name: S }, required: ["section", "name"] }), move: L({ type: "object", properties: { id: S, section: S }, required: ["id", "section"] }),
    take_off: L(S), put_back: L(S), add_words: L({ type: "object", properties: { text: S, style: { type: "string", enum: ["quote", "label", "big", "hand", "statement", "sticky"] }, section: S }, required: ["text"] }),
  }),
  tool("work_out_food", "Works out calories, protein, carbs and fat from Lively's food list (USDA). The only source of nutrition numbers. Without grams it lists common portions and their grams. serves divides the total.", { items: L({ type: "object", properties: { food: S, grams: N }, required: ["food"] }), serves: N }, ["items"]),
];
const FOOD = { type: "object", properties: { meal: one(MEAL), name: S, amount: S, kcal: N, protein: N, carbs: N, fat: N } };
const DIARY = [
  tool("look_at_food", "One day of the person's private food diary.", { day: { ...S, description: "YYYY-MM-DD. Today if left out." } }),
  tool("change_food", "Suggests adding, changing or removing food diary entries for one day. Numbers have to come from work_out_food or the person.", { day: S, add: L({ ...FOOD, required: ["meal", "name"] }), change: L({ ...FOOD, properties: { id: S, ...FOOD.properties }, required: ["id"] }), remove: L(S) }),
  tool("set_calorie_number", "Suggests changing the daily calorie number in their diary to one the person just told you, or null to clear it. Never propose a number.", { goal: { type: ["number", "null"] } }, ["goal"]),
];
export const toolsFor = (food: boolean): Tool[] => (food ? [...ANY, ...DIARY] : ANY);

const RUN: Record<string, (t: Turn, i: In) => Promise<unknown>> = {
  look_at_boards: lookAtBoards, look_at_board: lookAtBoard, change_thing: changeThing, make_thing: makeThing, add_recipe_to_cookbook: addRecipe, change_board: changeBoard, work_out_food: workOut,
  look_at_food: lookAtFood, change_food: changeFood, set_calorie_number: setGoal,
  look_at_recipes_and_plans: async (t) => { const [r, p] = await Promise.all([myGuides(t.userId, "recipe"), myGuides(t.userId, "program")]); return [...r.guides, ...p.guides].map((g) => ({ id: g.id, kind: g.kind, name: g.title, facts: ownFacts(g.data).join(", ") })); },
  open_thing: async (t, i) => {
    const x = await load(t.userId, str(i.id)), out = brief(clean(x.kind, x.value));
    if (JSON.stringify(out).length > MAX_READ) throw bad("This one is too long for the helper to read. It can still be changed by hand.");
    return { id: x.id, kind: x.kind, ...(out as object) };
  },
};
/** Runs one tool for the AI. A mistake comes back as words, so it can put it right. */
export async function useTool(t: Turn, name: string, input: unknown): Promise<{ text: string; failed: boolean }> {
  try {
    if (!toolsFor(t.food).some((x) => x.name === name)) throw bad("There's no such tool.");
    const out = await RUN[name](t, obj(input));
    return { text: typeof out === "string" ? out : JSON.stringify(out), failed: false };
  } catch (e) {
    if (e instanceof AppError) return { text: e.message, failed: true };
    throw e;
  }
}
