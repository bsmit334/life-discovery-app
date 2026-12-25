import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { cityToday } from "@/lib/dates";
import { addPiece, listPieces, updatePiece } from "@/lib/boardBlocks";
import { getBoardStyle, saveBoardStyle } from "@/lib/boardStyle";
import { BOARD_THEMES } from "@/lib/boardTheme";
import { addEditor, createBoard, listBoards } from "@/lib/boards";
import { cleanCookbook } from "@/lib/cookbookKinds";
import { cleanCollection } from "@/lib/collectionKinds";
import { addEntry, readDiary, saveFoodSettings } from "@/lib/foodDiary";
import { addOwnGuide, myGuides } from "@/lib/ownGuides";
import { cleanProgram, cleanRecipe } from "@/lib/ownKinds";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { PLAN_KITS } from "@/lib/workoutKits";
import { askHelper, helperIsPublic, helperMode, helperState } from "@/lib/helper";
import { costOf } from "@/lib/helper/brain";
import { applyEdits, EditError } from "@/lib/helper/edits";
import { compare, outline } from "@/lib/helper/outline";
import { addSpend, decide, listChanges, saveHelperSettings, spentThisMonth } from "@/lib/helper/store";
import { numbersIn, toolsFor, useTool, type Turn } from "@/lib/helper/tools";
import type { WorkoutPlan } from "@/lib/workoutKinds";

const KEYS = ["HELPER_MODEL", "HELPER_FOR", "HELPER_MONTHLY_LIMIT", "HELPER_DAILY_MESSAGES", "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL"];
const wipe = () => { for (const k of KEYS) delete process.env[k]; };
type Me = { id: string; username: string; role: "user" };
const join = async (name: string) => { const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as any; return { id: u.id, username: u.username, role: "user" } as Me; };
const turn = (me: Me, said = "", food = true): Turn => ({ userId: me.id, food, said: numbersIn(said), worked: new Set(), changes: [] });
const use = async (t: Turn, name: string, input: unknown = {}) => { const r = await useTool(t, name, input); if (r.failed) throw new Error(r.text); return r.text; };
const plan = () => PLAN_KITS.find((k) => k.id === "full")!.make();
const RECIPE = { about: "", serves: 4, ingredients: ["2 cups rice", "1 onion"], method: ["Chop", "Cook"], nutrition: { kcal: 400 } };
const recipe = (me: Me, title = "Chili") => addOwnGuide(me.id, { kind: "recipe", title, data: RECIPE, shared: false });
const count = async (sql: string, p: unknown[] = []) => Number((await (await db()).query(`select count(*)::int as n from ${sql}`, p))[0].n);

let me: Me;
beforeEach(async () => { wipe(); await freshDB(); me = await join("ana"); });
afterEach(() => { wipe(); vi.restoreAllMocks(); });

describe("off until it's switched on", () => {
  it("shows members nothing, and gives admins and named people the free version", async () => {
    const admin = { id: "a", username: "boss", role: "admin" as const };
    expect(helperMode(me)).toBe("off");
    expect(helperMode(null)).toBe("off");
    expect(helperMode(admin)).toBe("practice");
    await expect(helperState(me)).rejects.toMatchObject({ status: 404 });
    await expect(askHelper(me, { messages: [{ from: "me", text: "hi" }] })).rejects.toMatchObject({ status: 404 });
    process.env.HELPER_FOR = "everyone";
    expect(helperMode(me)).toBe("off"); // no key: "everyone" doesn't hand members the practice version
    process.env.HELPER_FOR = `x, @${me.username}`;
    expect(helperMode(me)).toBe("practice");
    process.env.HELPER_MODEL = "haiku";
    expect(helperMode(me)).toBe("practice");
    process.env.ANTHROPIC_API_KEY = "test";
    expect(helperMode(me)).toBe("on");
    expect(helperMode({ ...me, username: "other" })).toBe("off");
    expect(helperIsPublic()).toBe(false);
    process.env.HELPER_FOR = "everyone";
    expect(helperMode({ ...me, username: "other" })).toBe("on");
    expect(helperIsPublic()).toBe(true);
    process.env.HELPER_MODEL = "constructor";
    expect(helperMode({ ...me, username: "other" })).toBe("off");
  });
  it("asks before it reads anything, and forgets when it's turned off", async () => {
    process.env.HELPER_FOR = me.username;
    await expect(askHelper(me, { messages: [{ from: "me", text: "hi" }] })).rejects.toMatchObject({ status: 403 });
    expect(await saveHelperSettings(me.id, { on: true })).toEqual({ ready: true, started: true, food: false });
    await use(turn(me), "change_board", { name: "Big year" });
    await saveHelperSettings(me.id, { on: false });
    expect(await count("helper_changes")).toBe(0);
  });
  it("shows support instead of an answer when someone sounds in trouble", async () => {
    process.env.HELPER_FOR = me.username;
    await saveHelperSettings(me.id, { on: true });
    expect(await askHelper(me, { messages: [{ from: "me", text: "I want to hurt myself" }] })).toMatchObject({ support: true, changes: [] });
  });
  it("stops at the daily number of messages", async () => {
    Object.assign(process.env, { HELPER_FOR: me.username, HELPER_DAILY_MESSAGES: "1" });
    await saveHelperSettings(me.id, { on: true });
    const ask = () => askHelper(me, { messages: [{ from: "me", text: "hello" }] });
    expect((await ask()).text).toContain("practice mode");
    await expect(ask()).rejects.toMatchObject({ status: 429 });
  });
});

describe("edits", () => {
  const v = { title: "A", rows: [{ id: "a", name: "x", tags: ["1", "2"] }, { id: "b", name: "y" }], photo: "/p" };
  it("sets, adds, removes and moves without touching the original", () => {
    const out = applyEdits(v, [{ do: "set", path: ["rows", "a", "name"], value: "z" }, { do: "move", path: ["rows", "b"], at: 0 }, { do: "add", path: ["rows"], value: { name: "new" } }]) as typeof v;
    expect(out.rows.map((r) => r.name)).toEqual(["y", "z", "new"]);
    expect(out.rows[2].id).toBeTruthy();
    expect(v.rows[0].name).toBe("x");
  });
  it("refuses what isn't there, photos, and anything sneaky", () => {
    for (const path of [["nope"], ["rows", "c", "name"], ["photo"], ["__proto__", "x"], ["constructor", "prototype", "x"], ["rows", "a", "id"], []])
      expect(() => applyEdits(v, [{ do: "set", path, value: "x" }]), path.join(".")).toThrow(EditError);
  });
});

describe("before and after", () => {
  // Whatever can be saved has to be visible first: each change below must show at least one line.
  const seen = (kind: any, a: any, change: (x: any) => void) => { const b = structuredClone(a); change(b); return compare(outline(kind, a), outline(kind, b)); };
  it("shows every detail of a workout plan", () => {
    const a = plan();
    const cases: Record<string, (p: WorkoutPlan) => void> = {
      title: (p) => { p.title = "New"; }, about: (p) => { p.about = "New"; }, by: (p) => { p.by = p.by === "days" ? "order" : "days"; }, unit: (p) => { p.unit = p.unit === "lb" ? "kg" : "lb"; }, weeks: (p) => { p.weeks = 11; },
      days: (p) => { p.days = [...p.days.slice(1), p.days[0]]; }, name: (p) => { p.workouts[0].name = "Zed"; }, note: (p) => { p.workouts[0].note = "Slow"; }, "move name": (p) => { p.workouts[0].moves[0].name = "Zed"; }, "move note": (p) => { p.workouts[0].moves[0].note = "Slow"; },
      rest: (p) => { p.workouts[0].moves[0].rest = 77; }, reps: (p) => { p.workouts[0].moves[0].sets[0].reps = "77"; }, weight: (p) => { p.workouts[0].moves[0].sets[0].weight = 77; }, type: (p) => { p.workouts[0].moves[0].sets[0].type = "warm"; }, "one set less": (p) => { p.workouts[0].moves[0].sets.pop(); },
      order: (p) => { p.workouts[0].moves.reverse(); }, "one move less": (p) => { p.workouts[0].moves.pop(); }, "one workout less": (p) => { p.workouts.pop(); },
    };
    for (const k of Object.keys(a.workouts[0].moves[0])) if (!["id", "ex", "photo", "name", "note", "rest", "sets"].includes(k)) cases[`move ${k}`] = (p) => { const m = p.workouts[0].moves[0] as any; m[k] = typeof m[k] === "boolean" ? !m[k] : typeof m[k] === "number" ? m[k] + 1 : k === "track" ? (m[k] === "time" ? "reps" : "time") : typeof m[k] === "string" ? `${m[k]}x` : 7; };
    for (const [name, change] of Object.entries(cases)) expect(seen("workout", a, change).length, name).toBeGreaterThan(0);
  });
  it("shows every detail of recipes, fitness plans, cookbooks and lists", () => {
    const r = { title: "Chili", ...(cleanRecipe({ ...RECIPE, tips: "t", time: "1 h", link: "https://a.example/x" }) as any) };
    for (const [n, c] of Object.entries<(x: any) => void>({ title: (x) => { x.title = "B"; }, about: (x) => { x.about = "B"; }, serves: (x) => { x.serves = 8; }, time: (x) => { x.time = "2 h"; }, ing: (x) => { x.ingredients[0] = "3 cups rice"; }, method: (x) => { x.method.push("Eat"); }, tips: (x) => { x.tips = ""; }, link: (x) => { x.link = null; }, kcal: (x) => { x.nutrition.kcal = 1; }, protein: (x) => { x.nutrition.protein = 1; }, carbs: (x) => { x.nutrition.carbs = 1; }, fat: (x) => { x.nutrition.fat = 1; } })) expect(seen("recipe", r, c).length, n).toBeGreaterThan(0);
    const g = { title: "P", ...(cleanProgram({ about: "", weeks: 4, sessions: [{ id: "s", name: "A", time: "30 min", moves: [{ id: "m", name: "Squat", sets: "3", rest: "60 s", note: "" }] }], pattern: [[{ session: "s" }, { title: "Rest", detail: "" }]] }) as any) };
    expect(g.error).toBeUndefined();
    for (const [n, c] of Object.entries<(x: any) => void>({ weeks: (x) => { x.weeks = 6; }, about: (x) => { x.about = "B"; }, name: (x) => { x.sessions[0].name = "B"; }, time: (x) => { x.sessions[0].time = "1 h"; }, sets: (x) => { x.sessions[0].moves[0].sets = "5"; }, rest: (x) => { x.sessions[0].moves[0].rest = "9 s"; }, note: (x) => { x.sessions[0].moves[0].note = "B"; }, pattern: (x) => { x.pattern[0][1] = { title: "Walk", detail: "" }; } })) expect(seen("program", g, c).length, n).toBeGreaterThan(0);
    const l = cleanCollection({ title: "Books", statuses: [{ id: "a", name: "To read" }, { id: "b", name: "Read" }], fields: [{ id: "f", name: "Pages", type: "number" }], items: [{ id: "t", title: "Dune", status: "a", values: { f: 400 } }] }) as any;
    for (const [n, c] of Object.entries<(x: any) => void>({ about: (x) => { x.about = "B"; }, status: (x) => { x.items[0].status = "b"; }, stars: (x) => { x.items[0].stars = 5; }, note: (x) => { x.items[0].note = "B"; }, value: (x) => { x.items[0].values[Object.keys(x.items[0].values)[0]] = 1; }, statuses: (x) => { x.statuses[1].name = "Done"; }, field: (x) => { x.fields[0].name = "Length"; } })) expect(seen("collection", l, c).length, n).toBeGreaterThan(0);
    const b = cleanCookbook({ title: "Mine", chapters: [{ id: "c", name: "Soup" }], entries: [{ id: "e", title: "Pho", chapter: "c", note: "" }] }) as any;
    for (const [n, c] of Object.entries<(x: any) => void>({ about: (x) => { x.about = "B"; }, chapter: (x) => { x.chapters[0].name = "Stew"; }, move: (x) => { x.entries[0].chapter = null; }, less: (x) => { x.entries = []; } })) expect(seen("cookbook", b, c).length, n).toBeGreaterThan(0);
  });
});

describe("suggest, save, undo", () => {
  it("changes a workout plan only after a yes, and puts it back exactly", async () => {
    const p = await addPiece(me.id, { kind: "workout", data: plan(), boardId: null, section: "" }), t = turn(me);
    const open = JSON.parse(await use(t, "open_thing", { id: p.id })), w = open.workouts[0], m = w.moves[0];
    await use(t, "change_thing", { id: p.id, edits: [{ do: "set", path: ["workouts", w.id, "moves", m.id, "name"], value: "Push-up" }, { do: "remove", path: ["workouts", w.id, "moves", w.moves.at(-1).id] }] });
    const now = async () => (await listPieces(me.id, null)).pieces.find((x) => x.id === p.id)!.data as any;
    const before = await now();
    expect(before.workouts[0].moves[0].name).toBe(m.name);
    const [c] = t.changes;
    expect(JSON.stringify(c.lines)).toContain("Push-up");
    const twice = await Promise.allSettled([decide(me.id, c.id, "save"), decide(me.id, c.id, "save")]);
    expect(twice.some((x) => x.status === "fulfilled")).toBe(true);
    expect((await now()).workouts[0].moves).toHaveLength(w.moves.length - 1);
    expect((await now()).workouts[0].moves[0].ex).not.toBe(before.workouts[0].moves[0].ex);
    expect((await decide(me.id, c.id, "undo")).status).toBe("undone");
    expect(await now()).toEqual(before);
    await expect(decide(me.id, c.id, "save")).rejects.toMatchObject({ status: 409 });
  });
  it("won't write over something changed in between, before saving or before undoing", async () => {
    const p = await addPiece(me.id, { kind: "list", data: { title: "Shop", items: [{ id: "i", text: "Milk" }] }, boardId: null, section: "" }), t = turn(me);
    const add = async (text: string) => { await use(t, "change_thing", { id: p.id, edits: [{ do: "add", path: ["items"], value: { text } }] }); return t.changes.at(-1)!; };
    const a = await add("Eggs");
    await updatePiece(me.id, p.id, { data: { title: "Shop", items: [{ id: "i", text: "Bread" }] } });
    await expect(decide(me.id, a.id, "save")).rejects.toMatchObject({ status: 409 });
    const b = await add("Tea");
    await decide(me.id, b.id, "save");
    await updatePiece(me.id, p.id, { data: { title: "Shop", items: [{ id: "i", text: "Jam" }] } });
    await expect(decide(me.id, b.id, "undo")).rejects.toMatchObject({ status: 409 });
    expect(((await listPieces(me.id, null)).pieces[0].data as any).items.map((x: any) => x.text)).toEqual(["Jam"]);
  });
  it("keeps only the newest idea for the same thing, and only its owner can answer it", async () => {
    const r = await recipe(me), t = turn(me), other = await join("bo");
    for (const n of [6, 8]) await use(t, "change_thing", { id: r.id, edits: [{ do: "set", path: ["serves"], value: n }] });
    expect((await listChanges(me.id)).map((c) => c.lines[0].after)).toEqual(["8"]);
    await expect(decide(other.id, t.changes.at(-1)!.id, "save")).rejects.toMatchObject({ status: 404 });
    expect((await decide(me.id, t.changes.at(-1)!.id, "no")).status).toBe("dropped");
    await expect(use(t, "change_thing", { id: r.id, edits: [{ do: "set", path: ["serves"], value: 4 }] })).rejects.toThrow("wouldn't change anything");
  });
  it("adds a new recipe to a cookbook in one go, and undoes both", async () => {
    const p = await addPiece(me.id, { kind: "cookbook", data: { title: "Family", chapters: [{ id: "c", name: "Soup" }], entries: [] }, boardId: null, section: "" }), t = turn(me);
    await use(t, "add_recipe_to_cookbook", { cookbook: p.id, chapter: "soup", new_recipe: { title: "Pho", ingredients: ["Broth"], method: ["Simmer"] } });
    await decide(me.id, t.changes[0].id, "save");
    const [g] = (await myGuides(me.id, "recipe")).guides, book = async () => ((await listPieces(me.id, null)).pieces[0].data as any).entries;
    expect((await book())[0]).toMatchObject({ title: "Pho", ref: { type: "own", id: g.id } });
    expect(g.shared).toBe(false);
    await decide(me.id, t.changes[0].id, "undo");
    expect(await book()).toHaveLength(0);
    expect((await myGuides(me.id, "recipe")).guides).toHaveLength(0);
  });
  it("makes new plans, recipes and lists", async () => {
    const t = turn(me);
    await use(t, "make_thing", { kind: "workout", title: "Dumbbells", data: { by: "days", days: [["a"], [], [], [], [], [], []], workouts: [{ id: "a", name: "Push", moves: [{ name: "Bench press", sets: [{ reps: "8-12" }] }] }] } });
    await use(t, "make_thing", { kind: "recipe", title: "Toast", data: { ingredients: ["Bread"], method: ["Toast it"] } });
    await use(t, "make_thing", { kind: "list", title: "Pack", data: { items: [{ text: "Socks" }] } });
    for (const c of t.changes) await decide(me.id, c.id, "save");
    const w = (await listPieces(me.id, null)).pieces.find((x) => x.kind === "workout")!.data as unknown as WorkoutPlan;
    expect(w.workouts[0].moves[0].ex).toBeTruthy();
    expect(w.days[0]).toEqual([w.workouts[0].id]);
    expect((await myGuides(me.id, "recipe")).guides[0].title).toBe("Toast");
  });
});

describe("boards", () => {
  it("changes the look, sections and what goes where, then puts it all back", async () => {
    const p = await addPiece(me.id, { kind: "note", data: { title: "Idea", text: "x" }, boardId: null, section: "" }), t = turn(me);
    const before = (await getBoardStyle(me.id)).style;
    await use(t, "change_board", { name: "Big year", look: "vision", add_sections: ["Travel plans"], move: [{ id: p.id, section: "Travel plans" }], add_words: [{ text: "Go far", section: "Travel plans" }] });
    await decide(me.id, t.changes[0].id, "save");
    const s = (await getBoardStyle(me.id)).style, key = s.sections.find((x) => x.name === "Travel plans")!.key;
    expect(s).toMatchObject({ title: "Big year" });
    expect(s.cards.at(-1)).toMatchObject({ text: "Go far", section: key });
    const at = async () => (await listPieces(me.id, null)).pieces[0].section;
    expect(await at()).toBe(key);
    await decide(me.id, t.changes[0].id, "undo");
    expect((await getBoardStyle(me.id)).style).toEqual(before);
    expect(await at()).toBe("");
    // Taking something off the board hides it, never deletes it.
    await use(t, "change_board", { take_off: [p.id] });
    await decide(me.id, t.changes.at(-1)!.id, "save");
    expect((await getBoardStyle(me.id)).style.off).toContain(p.id);
    expect((await listPieces(me.id, null)).pieces).toHaveLength(1);
  });
  it("changes another board of yours, but not one a friend made", async () => {
    const bo = await join("bo");
    await setFollow(me.id, bo.username, true); await setFollow(bo.id, me.username, true);
    const b = await createBoard(bo.id, { name: "Ours", visibility: "private" });
    await addEditor(bo.id, b.id, me.id);
    const theirs = await addPiece(bo.id, { kind: "note", data: { title: "Secret", text: "hidden words" }, boardId: b.id, section: "", shared: true });
    const mine = await createBoard(me.id, { name: "Mine", visibility: "private" });
    const t = turn(me), list = await use(t, "look_at_boards");
    expect(list).toContain("Mine"); expect(list).not.toContain("Ours");
    await expect(use(t, "look_at_board", { board: b.id })).rejects.toThrow("boards you made");
    await expect(use(t, "change_board", { board: b.id, name: "X" })).rejects.toThrow("boards you made");
    await expect(use(t, "open_thing", { id: theirs.id })).rejects.toThrow("friend made");
    await use(t, "change_board", { board: mine.id, name: "New name" });
    await decide(me.id, t.changes[0].id, "save");
    expect((await listBoards(me.id)).boards.find((x) => x.id === mine.id)!.name).toBe("New name");
    // On your own shared board, what a friend made isn't even listed.
    await addEditor(me.id, mine.id, bo.id);
    await addPiece(bo.id, { kind: "note", data: { title: "Bo wrote this", text: "x" }, boardId: mine.id, section: "", shared: true });
    expect(await use(t, "look_at_board", { board: mine.id })).not.toContain("Bo wrote this");
  });
  it("knows every colour combination, and can put one on and take it off again", async () => {
    await saveBoardStyle(me.id, { bgColor: "#123456" });
    const t = turn(me), before = (await getBoardStyle(me.id)).style;
    const colours = (toolsFor(false).find((x) => x.name === "change_board")!.input_schema.properties as any).colours;
    expect(colours.enum).toEqual(Object.keys(BOARD_THEMES));
    for (const c of colours.enum) expect(colours.description).toContain(c);
    await use(t, "change_board", { colours: "matcha" });
    expect(t.changes[0].lines).toContainEqual({ label: "Colours", before: "Lively", after: "Matcha" });
    await decide(me.id, t.changes[0].id, "save");
    expect((await getBoardStyle(me.id)).style).toMatchObject({ theme: "matcha", bgColor: null });
    await decide(me.id, t.changes[0].id, "undo");
    expect((await getBoardStyle(me.id)).style).toEqual(before);
  });
  it("never opens journals or bookings", async () => {
    const j = await addPiece(me.id, { kind: "journal", data: { title: "Diary" }, boardId: null, section: "" }), k = await addPiece(me.id, { kind: "booking", data: { title: "Flight", code: "ABC123" }, boardId: null, section: "" }), t = turn(me);
    for (const x of [j, k]) await expect(use(t, "open_thing", { id: x.id })).rejects.toThrow("doesn't open");
    expect(await use(t, "look_at_board")).not.toContain("ABC123");
  });
});

describe("food", () => {
  const start = (extra = {}) => saveFoodSettings(me.id, { numbers: true, macros: false, goal: null, ...extra });
  it("isn't there at all unless the person allows it", async () => {
    await start();
    expect(toolsFor(false).some((x) => /food$|calorie/.test(x.name) && x.name !== "work_out_food")).toBe(false);
    for (const n of ["look_at_food", "change_food", "set_calorie_number"]) expect(await useTool(turn(me, "", false), n, {})).toMatchObject({ failed: true });
  });
  it("only takes calories from the food list or the person", async () => {
    await start();
    const t = turn(me), add = (kcal: number) => use(t, "change_food", { add: [{ meal: "lunch", name: "Rice", amount: "150 g", kcal }] });
    await expect(add(333)).rejects.toThrow("isn't a number the person gave");
    const w = JSON.parse(await use(t, "work_out_food", { items: [{ food: "rice", grams: 150 }] }));
    await add(w.items[0].kcal);
    await decide(me.id, t.changes[0].id, "save");
    const [e] = (await readDiary(me.id, cityToday())).entries;
    expect(e.kcal).toBe(w.items[0].kcal);
    await decide(me.id, t.changes[0].id, "undo");
    expect((await readDiary(me.id, cityToday())).entries).toHaveLength(0);
    const r = await recipe(me);
    await expect(use(t, "change_thing", { id: r.id, edits: [{ do: "set", path: ["nutrition", "kcal"], value: 512 }] })).rejects.toThrow("isn't a number");
    await use(turn(me, "it's 512 calories"), "change_thing", { id: r.id, edits: [{ do: "set", path: ["nutrition", "kcal"], value: 512 }] });
  });
  it("changes and removes entries, and undo brings back what was there", async () => {
    await start();
    const e = await addEntry(me.id, { day: cityToday(), meal: "lunch", name: "Soup", amount: "1 bowl", kcal: 200 }), t = turn(me);
    await use(t, "change_food", { remove: [e.id] });
    await decide(me.id, t.changes[0].id, "save");
    expect((await readDiary(me.id, cityToday())).entries).toHaveLength(0);
    await decide(me.id, t.changes[0].id, "undo");
    expect((await readDiary(me.id, cityToday())).entries[0]).toMatchObject({ name: "Soup", kcal: 200 });
  });
  it("never picks a calorie number, and never goes under 1,200", async () => {
    await start();
    await expect(use(turn(me, "help me set a goal"), "set_calorie_number", { goal: 1800 })).rejects.toThrow("Only the person");
    await expect(use(turn(me, "set it to 900"), "set_calorie_number", { goal: 900 })).rejects.toThrow();
    const t = turn(me, "make it 2,200");
    await use(t, "set_calorie_number", { goal: 2200 });
    await decide(me.id, t.changes[0].id, "save");
    expect((await readDiary(me.id, cityToday())).settings).toMatchObject({ goal: 2200, numbers: true });
  });
  it("keeps numbers out of sight for people who turned them off", async () => {
    await start();
    await addEntry(me.id, { day: cityToday(), meal: "lunch", name: "Soup", amount: "", kcal: 277 });
    await start({ numbers: false });
    const t = turn(me, "2000");
    expect(await use(t, "look_at_food")).not.toContain("277");
    await expect(use(t, "set_calorie_number", { goal: 2000 })).rejects.toThrow("turned calorie numbers off");
  });
  it("forgets what it suggested about food when the switch goes off", async () => {
    await start(); await saveHelperSettings(me.id, { on: true, food: true });
    await use(turn(me), "change_food", { add: [{ meal: "snack", name: "Apple" }] });
    await saveHelperSettings(me.id, { food: false });
    expect(await count("helper_changes")).toBe(0);
  });
});

describe("the free stand-in", () => {
  it("does what its examples say, on real things", async () => {
    process.env.HELPER_FOR = me.username;
    await saveHelperSettings(me.id, { on: true, food: true });
    await addPiece(me.id, { kind: "workout", data: plan(), boardId: null, section: "" });
    await addPiece(me.id, { kind: "list", data: { title: "Groceries", items: [] }, boardId: null, section: "" });
    await recipe(me); await saveFoodSettings(me.id, { numbers: true, macros: false, goal: null });
    const ask = (text: string, about?: string) => askHelper(me, { messages: [{ from: "me", text }], about });
    for (const x of ["Add oat milk to my groceries list", "Make my workout shorter", "Make my chili recipe serve 8", "Rename my board to Big year", "Add a section called Travel to my board", "Log 150 g cooked rice", "Set my calorie number to 2200"]) {
      const a = await ask(x);
      expect(a.changes, `${x}: ${a.text}`).toHaveLength(1);
      expect((await decide(me.id, a.changes[0].id, "save")).status).toBe("saved");
    }
    expect((await myGuides(me.id, "recipe")).guides[0].data).toMatchObject({ serves: 8, ingredients: ["4 cups rice", "2 onions"] });
    expect((await ask("What's the weather?")).changes).toHaveLength(0);
  });
});

describe("Claude, with a pretend server in its place", () => {
  let server: Server, asked: any[], replies: any[];
  const say = (content: any[], stop_reason: string, usage = {}) => ({ id: "msg", type: "message", role: "assistant", model: "m", content, stop_reason, stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...usage } });
  const text = (t: string) => ({ type: "text", text: t }), tool = (name: string, input: unknown, id = "tu_1") => ({ type: "tool_use", id, name, input });
  const ask = (t = "Rename my board to Big year") => askHelper(me, { messages: [{ from: "me", text: t }], about: "board" });
  beforeEach(async () => {
    asked = []; replies = [];
    server = createServer((req, res) => { let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => { asked.push({ key: req.headers.authorization, ...JSON.parse(b) }); const r = replies.shift() ?? { status: 500 }; res.writeHead(r.status ?? 200, { "content-type": "application/json" }); res.end(JSON.stringify(r.status ? { type: "error", error: { type: "x", message: "private words" } } : r)); }); });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    Object.assign(process.env, { HELPER_MODEL: "haiku", ANTHROPIC_API_KEY: "test-key", HELPER_FOR: "everyone", ANTHROPIC_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
    await saveHelperSettings(me.id, { on: true });
  });
  afterEach(() => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()); }));

  it("runs its tools, hands back mistakes, and counts the cost", async () => {
    const think = { type: "thinking", thinking: "", signature: "sig" };
    replies = [say([think, tool("look_at_boards", {}, "a"), tool("open_thing", { id: "bb_nope" }, "b")], "tool_use"), say([tool("change_board", { name: "Big year" })], "tool_use", { cache_read_input_tokens: 5000 }), say([text("Here it is.")], "end_turn")];
    const a = await ask();
    expect(a).toMatchObject({ text: "Here it is.", changes: [{ status: "waiting", area: "board" }] });
    expect(asked).toHaveLength(3);
    expect(asked[0]).toMatchObject({ key: "Bearer test-key", model: "claude-haiku-5-5", output_config: { effort: "medium" } });
    expect(asked[0].tools.map((x: any) => x.name)).not.toContain("look_at_food");
    expect(asked[1].messages[1].content[0]).toEqual(think); // its thinking goes back exactly as it came
    expect(asked[1].messages[2].content.map((x: any) => [x.tool_use_id, !!x.is_error])).toEqual([["a", false], ["b", true]]);
    expect(await spentThisMonth()).toBeCloseTo(3 * (1000 * 0.1 + 100 * 0.5) + 5000 * 0.01, 3);
  });
  it("never sends who the person is", async () => {
    replies = [say([text("Hi")], "end_turn")];
    await ask("hello");
    const sent = JSON.stringify(asked[0]);
    for (const x of [me.id, me.username, "ana@test.dev"]) expect(sent.includes(`"${x}"`) || sent.includes(`@${x}`) || (x !== "ana" && sent.includes(x)), x).toBe(false);
  });
  it("shows a plain message when anything goes wrong, and drops half-made suggestions", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    replies = [say([tool("change_board", { name: "Big year" })], "tool_use"), { status: 401 }];
    await expect(ask()).rejects.toMatchObject({ status: 503, message: expect.stringContaining("Nothing was changed") });
    expect(await listChanges(me.id)).toHaveLength(0);
    expect(JSON.stringify(log.mock.calls)).not.toContain("private words");
    for (const stop of ["max_tokens", "schema_enforcement_failed"]) { replies = [say([tool("change_board", { name: "Cut o" })], stop)]; await expect(ask()).rejects.toMatchObject({ status: 503 }); }
    replies = [say([], "refusal")];
    await expect(ask()).rejects.toMatchObject({ status: 422 });
    expect(await count("helper_changes where status = 'waiting'")).toBe(0);
  });
  it("stops before the next call once the month's money is used", async () => {
    process.env.HELPER_MONTHLY_LIMIT = "1";
    await addSpend(999_900);
    replies = [say([tool("look_at_boards", {})], "tool_use"), say([text("no")], "end_turn")];
    await expect(ask()).rejects.toMatchObject({ status: 503, message: expect.stringContaining("limit for this month") });
    expect(asked).toHaveLength(1);
    await expect(ask()).rejects.toThrow("limit for this month");
    expect(asked).toHaveLength(1);
  });
  it("gives up after a few rounds instead of going round forever", async () => {
    replies = Array.from({ length: 20 }, () => say([tool("look_at_boards", {})], "tool_use"));
    await expect(ask()).rejects.toMatchObject({ status: 503 });
    expect(asked).toHaveLength(8);
  });
  it("charges more for very long calls to the small model", () => {
    expect(costOf("haiku", { input_tokens: 1000, output_tokens: 1000 })).toBeCloseTo(600);
    expect(costOf("haiku", { input_tokens: 1000, output_tokens: 1000, cache_read_input_tokens: 100_000 })).toBeCloseTo(500 + 2500 + 5000);
    expect(costOf("sonnet", { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1000, cache_read_input_tokens: 1000 })).toBeCloseTo(2600);
  });
});

it("goes in the download of your data, and goes when the account does", async () => {
  await saveHelperSettings(me.id, { on: true });
  await use(turn(me), "change_board", { name: "Big year" });
  expect((await exportMyData(me.id) as any).helperChanges).toHaveLength(1);
  await deleteMyAccount(me.id);
  expect(await count("helper_changes") + await count("helper_settings")).toBe(0);
});
