import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addDays, cityToday } from "@/lib/dates";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, createBoard, removeEditor } from "@/lib/boards";
import { addPiece, listPieces, piecesForVisitors, removePiece, updatePiece } from "@/lib/boardBlocks";
import { addOwnGuide, deleteOwnGuide } from "@/lib/ownGuides";
import { openRecipes, recipePicks } from "@/lib/bookServer";
import { reachPiece } from "@/lib/boardBlocks";
import { deleteWorkout, listWorkouts, saveWorkout, trainedDays } from "@/lib/workoutStore";
import { EXERCISES } from "@/lib/programs/exercises";
import { LIVELY_PLANS, PLAN_KITS, knowMove, makeMove, planFromLively, weekMuscles } from "@/lib/workoutKits";
import { cleanWorkoutPlan, lastTime, newBests, newSet, nextUp, nextWeight, pairLabels, plates, readPlan, readSecs, saySecs, weekSlots, type WorkoutLog, type WorkoutPlan } from "@/lib/workoutKinds";
import { COOKBOOK_KITS, addToShop, aisleOf, cleanCookbook, newEntry, readRecipe, scaleLine, timersIn, usedIn, type Cookbook } from "@/lib/cookbookKinds";
import { COLLECTION_KITS, arranged, cleanCollection, newThing, sayValue, totals } from "@/lib/collectionKinds";

const today = cityToday();
const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};
const kit = (id: string) => PLAN_KITS.find((k) => k.id === id)!.make();
const log = (p: Partial<WorkoutLog>): WorkoutLog => ({ id: "wl_x", planId: null, day: "2026-12-21", workoutId: "a", name: "A", unit: "lb", far: "km", moves: [], mins: null, effort: null, note: "", ...p });
const did = (weight: number, reps: number[]) => reps.map((r) => ({ type: "normal" as const, reps: r, weight, secs: null, dist: null }));

describe("workout plans", () => {
  it("has ready-made plans that are already clean and only use moves from the guide", () => {
    for (const p of [...PLAN_KITS.map((k) => k.make()), ...LIVELY_PLANS.map(planFromLively)]) {
      expect(cleanWorkoutPlan(p)).toEqual(p);
      for (const m of p.workouts.flatMap((w) => w.moves)) if (m.ex) expect(EXERCISES[m.ex], m.ex).toBeTruthy();
      expect(p.days.flat().every((id) => p.workouts.some((w) => w.id === id))).toBe(true);
    }
    expect(weekMuscles(kit("full")).length).toBeGreaterThan(3);
  });
  it("makes sense of anything it's sent", () => {
    const p = cleanWorkoutPlan({ title: 7, by: "x", weeks: -2, workouts: [{ id: "a", name: "Legs", moves: [{ name: "Squat", track: "?", sets: [{ reps: "8-12", weight: "abc" }, null] }] }, "no"], days: [["a", "gone"], "x"] });
    expect(p.workouts).toHaveLength(1);
    expect(p.days).toHaveLength(7);
    expect(p.days[0]).toEqual(["a"]);
    expect(cleanWorkoutPlan(p)).toEqual(p);
  });
  it("counts a missed workout on whichever day you get to it", () => {
    const base = cleanWorkoutPlan({ title: "P", by: "days", workouts: [{ id: "a", name: "A", moves: [] }, { id: "b", name: "B", moves: [] }], days: [["a"], [], ["b"], [], [], [], []] });
    // Monday the 21st. On Tuesday, Monday's is still there to do.
    expect(nextUp(base, [], "2026-12-22")).toMatchObject({ workout: { id: "a" }, when: "missed" });
    const done = [log({ day: "2026-12-22" })];
    expect(weekSlots(base, done, "2026-12-22").map((s) => s.done)).toEqual([true, false]);
    expect(nextUp(base, done, "2026-12-22")).toMatchObject({ workout: { id: "b" }, when: "later", day: "2026-12-23" });
    const turns: WorkoutPlan = { ...base, by: "order" };
    expect(nextUp(turns, [], "2026-12-22")?.workout.id).toBe("a");
    expect(nextUp(turns, done, "2026-12-26")?.workout.id).toBe("b");
  });
  it("goes up in weight only once every set reached the top of its reps", () => {
    const m = { ...makeMove("bench", "Bench press"), step: 5, sets: [1, 2, 3].map(() => newSet({ reps: "8-10" })) };
    expect(nextWeight(m, { sets: did(100, [10, 10, 10]) })).toEqual({ weight: 105, up: true });
    expect(nextWeight(m, { sets: did(100, [10, 10, 9]) })).toEqual({ weight: 100, up: false });
    expect(nextWeight(m, { sets: did(100, [10, 10]) })?.up).toBe(false);
  });
  it("remembers last time in your units, and spots a new best", () => {
    const move = { ex: "bench", name: "Bench press", track: "weight" as const, note: "" };
    const a = log({ id: "wl_1", day: "2026-12-14", moves: [{ ...move, sets: did(100, [8]) }] }), b = log({ id: "wl_2", moves: [{ ...move, sets: did(105, [6]) }] });
    expect(lastTime([a], move, { unit: "kg", far: "km" })?.sets[0].weight).toBe(45.5);
    expect(newBests(a, [])).toEqual([]);
    expect(newBests(b, [a])).toMatchObject([{ name: "Bench press", set: { weight: 105 } }]);
    expect(plates(135, "lb")).toEqual([45]);
    expect(plates(40, "lb")).toBeNull();
  });
  it("reads a plan pasted from notes", () => {
    const [push, pull] = readPlan("Push day\nBench press 3x8-10 @ 135 lbs\n- Shoulder press 3 x 12\nPlank 3x30s\n\nPull day:\n1. Lat pulldown 4 sets of 10", knowMove);
    expect([push.name, pull.name]).toEqual(["Push day", "Pull day"]);
    expect(push.moves[0]).toMatchObject({ ex: "bench", sets: [{ reps: "8-10", weight: 135 }, {}, {}] });
    expect(push.moves[2]).toMatchObject({ track: "time", sets: [{ secs: 30 }, {}, {}] });
    expect(pull.moves[0].sets).toHaveLength(4);
    expect([readSecs("1:30"), readSecs("45"), saySecs(90)]).toEqual([90, 45, "1:30"]);
    expect(Object.values(pairLabels([{ id: "x", link: true }, { id: "y", link: false }, { id: "z", link: false }]))).toEqual(["A1", "A2", ""]);
  });
});

describe("cookbooks", () => {
  it("has ready-made books that are already clean", () => { for (const k of COOKBOOK_KITS) expect(cleanCookbook(k.book)).toEqual(k.book); });
  it("changes amounts, and leaves sizes and temperatures alone", () => {
    const cases: [string, number, string][] = [["1 1/2 cups flour", 2, "3 cups flour"], ["½ tsp salt", 2, "1 tsp salt"], ["2-3 cloves garlic", 2, "4-6 cloves garlic"], ["200 g rice (about 1 cup)", 0.5, "100 g rice (about 1 cup)"], ["1 onion, cut into 2 cm pieces", 2, "2 onions, cut into 2 cm pieces"], ["3 tbsp butter, 1 onion (diced), 4 garlic cloves", 2, "6 tbsp butter, 2 onions (diced), 8 garlic cloves"], ["1 tsp each paprika, salt", 2, "2 tsp each paprika, salt"], ["2 cups rice", 0.5, "1 cup rice"], ["Salt to taste", 3, "Salt to taste"], ["2 x 400 g cans tomatoes", 2, "4 x 400 g cans tomatoes"]];
    for (const [s, k, out] of cases) expect(scaleLine(s, k), s).toBe(out);
  });
  it("finds the timers and ingredients in a step", () => {
    expect(timersIn("Simmer 20 to 25 minutes, then rest for 1 hour.").map((t) => t.secs)).toEqual([1200, 3600]);
    expect(timersIn("Heat the oven to 400.")).toEqual([]);
    expect(usedIn("Fry the onions in the oil.", ["2 onions, diced", "1 tbsp olive oil", "1 cup rice"])).toEqual(["2 onions, diced", "1 tbsp olive oil"]);
  });
  it("adds up a shopping list by aisle", () => {
    let shop = addToShop([], ["2 onions, diced", "1 cup rice", "4 cups water"]);
    shop = addToShop(shop, ["1 onion, sliced", "1/2 cup rice", "500 g chicken thighs"]);
    expect(shop.map((s) => s.text)).toEqual(["3 onions", "1 1/2 cups rice", "500 g chicken thighs"]);
    expect(["Milk", "bananas", "frozen peas", "smoked paprika"].map(aisleOf)).toEqual(["dairy", "produce", "frozen", "spice"]);
    expect(addToShop([], ["Sauce: 3 tbsp mayo, 1 tbsp ketchup", "Pickles, salt, chopped onion", "1 onion, 7 cm ginger", "Basil, chopped"]).map((s) => s.text)).toEqual(["3 tbsp mayo", "1 tbsp ketchup", "Pickles", "Salt", "Chopped onion", "1 onion, 7 cm ginger", "Basil"]);
    // Something already bought isn't quietly made bigger.
    expect(addToShop([{ ...shop[0], done: true }], ["1 onion"])).toHaveLength(2);
  });
  it("sorts out a recipe pasted whole", () => {
    expect(readRecipe("Lentil soup\nServes 4\nTotal time: 35 min\n\nIngredients:\n• 1 cup red lentils\n• 1 onion\nMethod\n1. Fry the onion.\n2. Add the lentils and simmer 20 minutes.\nNotes\nFreezes well"))
      .toEqual({ title: "Lentil soup", serves: 4, time: "35 min", ingredients: ["1 cup red lentils", "1 onion"], method: ["Fry the onion.", "Add the lentils and simmer 20 minutes."] });
    expect(readRecipe("Eggs on toast\n2 eggs\n1 slice bread\nToast the bread.\nFry the eggs.")).toMatchObject({ ingredients: ["2 eggs", "1 slice bread"], method: ["Toast the bread.", "Fry the eggs."] });
  });
});

describe("your own lists", () => {
  it("has ready-made lists that are already clean, sorts them and adds them up", () => {
    for (const k of COLLECTION_KITS) expect(cleanCollection(k.collection)).toEqual(k.collection);
    const c = cleanCollection({ title: "Gifts", stars: true, sort: "stars", fields: [{ id: "p", name: "Price", type: "money" }], items: [newThing("Scarf", { values: { p: 30 }, stars: 2 }), newThing("Book", { values: { p: 20.5 }, stars: 5 })] });
    expect(arranged(c).map((t) => t.title)).toEqual(["Book", "Scarf"]);
    expect(arranged(c, null, "sca")).toHaveLength(1);
    expect(totals(c, c.items)[0].total).toContain("50.50");
    expect(sayValue(c.fields[0], 30)).toContain("30");
  });
  it("keeps what's filled in when a choice is taken away", () => {
    const c = cleanCollection({ fields: [{ id: "s", name: "Size", type: "choice", options: ["Small"] }], items: [newThing("Shirt", { values: { s: "Large" } })] });
    expect(c.items[0].values.s).toBe("Large");
  });
});

describe("saving them", () => {
  beforeEach(freshDB);
  const recipe = { ingredients: ["1 cup rice"], method: ["Boil it."] };
  const pair = async () => {
    const a = await join("Ana"), b = await join("Ben");
    await setFollow(a, names[b], true);
    await setFollow(b, names[a], true);
    const board = await createBoard(a, { name: "Us" });
    await addEditor(a, board.id, b);
    return { a, b, board: board.id };
  };

  it("keeps what you did to yourself, even on a shared plan, and after the plan is gone", async () => {
    const { a, b, board } = await pair();
    const plan = await addPiece(a, { kind: "workout", data: kit("full"), boardId: board, shared: true });
    const w = (plan.data as WorkoutPlan).workouts[0];
    const body = { id: "wl_first", planId: plan.id, workoutId: w.id, name: w.name, day: today, moves: [{ name: "Squat", track: "weight", sets: did(100, [8]) }] };
    await saveWorkout(a, body);
    await saveWorkout(a, { ...body, note: "again" });
    expect((await listWorkouts(a)).logs).toMatchObject([{ id: "wl_first", planId: plan.id, note: "again" }]);
    expect((await listWorkouts(b)).logs).toEqual([]);
    await expect(saveWorkout(b, body)).rejects.toThrow("Not found");
    await deleteWorkout(b, "wl_first");
    expect(await trainedDays(a)).toHaveLength(1);
    // Ben can follow and change the plan, with a history of their own.
    expect((await listPieces(b, board)).pieces.map((p) => p.id)).toEqual([plan.id]);
    await saveWorkout(b, { ...body, id: "wl_ben" });
    expect(await trainedDays(a)).toHaveLength(1);
    await expect(saveWorkout(a, { ...body, id: "wl_later", day: addDays(today, 9) })).rejects.toThrow("hasn't come yet");
    expect(await piecesForVisitors(a, board, new Set())).toEqual([]);
    await removePiece(a, plan.id);
    expect((await listWorkouts(a)).logs).toMatchObject([{ planId: null, name: w.name }]);
    expect(JSON.stringify(await exportMyData(a))).toContain("Squat");
    await deleteMyAccount(a);
    expect(await (await db()).query("select id from workout_logs where user_id = $1", [a])).toEqual([]);
  }, 60_000);

  it("opens an unshared recipe only to friends of the cookbook it was put in", async () => {
    const { a, b, board } = await pair(), c = await join("Cam");
    const mine = await addOwnGuide(a, { kind: "recipe", title: "Secret rice", data: recipe, shared: false });
    const ref = { type: "own" as const, id: mine.id }, entry = newEntry({ title: "Secret rice", ref });
    // Nobody else can pull it into a book of their own, even claiming it was put there by its writer.
    await expect(addPiece(c, { kind: "cookbook", data: cleanCookbook({ title: "Mine", entries: [{ ...entry, by: a }] }) })).rejects.toThrow("isn't a recipe you can add");
    await expect(addPiece(b, { kind: "cookbook", boardId: board, shared: true, data: cleanCookbook({ title: "Mine", entries: [{ ...entry, by: a }] }) })).rejects.toThrow("isn't a recipe you can add");
    const book = await addPiece(a, { kind: "cookbook", boardId: board, shared: true, data: cleanCookbook({ title: "Ours", entries: [entry] }) });
    const row = (await reachPiece(b, book.id)) as never;
    expect((await openRecipes(b, row, [entry.id])).recipes[entry.id]).toMatchObject({ title: "Secret rice", mine: false, data: { ingredients: ["1 cup rice"] } });
    await expect(reachPiece(c, book.id)).rejects.toThrow();
    // Ben can change the book and Ana's recipe stays open in it.
    const now = (await listPieces(b, board)).pieces[0];
    await updatePiece(b, book.id, { base: now.updatedAt, data: { ...(now.data as Cookbook), title: "Our food" } });
    expect((await openRecipes(b, (await reachPiece(b, book.id)) as never, [entry.id])).recipes[entry.id]).toBeTruthy();
    expect((await recipePicks(b)).mine).toEqual([]);
    expect((await recipePicks(a)).mine).toMatchObject([{ title: "Secret rice" }]);
    expect((await recipePicks(b)).lively.length).toBeGreaterThan(5);
    await removeEditor(a, board, b);
    await expect(reachPiece(b, book.id)).rejects.toThrow();
    await deleteOwnGuide(a, mine.id);
    expect((await openRecipes(a, (await reachPiece(a, book.id)) as never, [entry.id])).recipes[entry.id]).toBeNull();
  }, 60_000);

  it("only takes photos that are this person's own", async () => {
    const a = await join("Ana");
    const list = (photo: string) => addPiece(a, { kind: "collection", data: cleanCollection({ title: "L", items: [newThing("X", { photo })] }) });
    await expect(list("https://evil.example/track.gif")).rejects.toThrow("didn't upload");
    await expect(list(`u/${"someoneelse"}/${"a".repeat(24)}.jpg`)).rejects.toThrow("didn't upload");
    await expect(list("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg")).resolves.toBeTruthy();
  });

  it("stays hidden, and breaks nothing, until the database update runs", async () => {
    const a = await join("Ana");
    await (await db()).query("drop table workout_logs");
    expect(await trainedDays(a)).toBeNull();
    await expect(listWorkouts(a)).rejects.toThrow();
    await expect(exportMyData(a)).resolves.toBeTruthy();
    expect((await listPieces(a, null)).available).toBe(true);
  });
});
