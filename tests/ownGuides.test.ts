import { beforeEach, describe, expect, it } from "vitest";
import { addPiece, listPieces } from "@/lib/boardBlocks";
import { freshDB } from "./helpers";
import { setBlock } from "@/lib/blocks";
import { db } from "@/lib/db";
import { addDays, cityToday } from "@/lib/dates";
import { addEntry, clearDiary, deleteEntry, diaryDay, readDiary, saveFoodSettings, updateEntry } from "@/lib/foodDiary";
import { averageDay, cleanSettings, NO_TARGETS, portionOf, withKcal } from "@/lib/foodKinds";
import { searchFoods } from "@/lib/foods";
import { RECIPES } from "@/lib/guides/recipes";
import { checkText } from "@/lib/moderation";
import { addOwnGuide, deleteOwnGuide, myGuides, readOwnGuide, reportOwnGuide, setGuideHidden, sharedGuides, startFrom, updateOwnGuide } from "@/lib/ownGuides";
import { cleanProgram, cleanRecipe, ownKeys, ownPlanId, ownSessions, ownWeeks, planFromProgram, recipeFromGuide, wordsIn, type OwnProgram } from "@/lib/ownKinds";
import { listCareerPlans, saveCareerPlan } from "@/lib/plans";
import { PROGRAMS, programWeeks } from "@/lib/programs";
import { deleteMyAccount, exportMyData, signup, type PublicUser } from "@/lib/services";

const soup = { ingredients: ["1 cup lentils"], method: ["Boil for 20 minutes."], serves: "4", nutrition: { kcal: "310" } };
const split = { weeks: 4, sessions: [{ id: "a", name: "Legs", moves: [{ ex: "back-squat", sets: "3 × 8" }, { name: "Sled drag", sets: "4 rounds" }] }], pattern: [[{ session: "a" }, { title: "Easy run", detail: "5 km" }]] };
const user = (n: string) => signup({ email: `${n}@x.ca`, password: "tall-green-lamp-9", name: n });
const real = async (u: PublicUser) => { await (await db()).query("update users set review_status = 'ok' where id = $1", [u.id]); };

describe("cleaning", () => {
  it("copies every built-in program and recipe without losing anything", () => {
    for (const p of PROGRAMS) {
      const c = cleanProgram(planFromProgram(p).data) as OwnProgram;
      const want = programWeeks(p).map((w) => w.days.map((d) => [d.key, d.title, d.detail ?? ""]));
      expect(ownWeeks(c).map((w) => w.days.map((d) => [d.key, d.title, d.detail ?? ""])), p.id).toEqual(want);
      expect(ownSessions(c).map((s) => s.moves.length), p.id).toEqual(p.sessions.map((s) => s.moves.length));
      for (const s of c.sessions) for (const m of s.moves) expect(m.sets.length, `${p.id} ${m.name}`).toBeLessThan(240);
    }
    for (const g of RECIPES) {
      const { title, data } = recipeFromGuide(g), c = cleanRecipe(data);
      if ("error" in c) throw new Error(c.error);
      expect(c.ingredients).toEqual(data.ingredients);
      expect(c.method).toEqual(data.method);
      expect(checkText(wordsIn(title, c)).action, title).not.toBe("block");
    }
  });
  it("says what's missing, and drops what doesn't belong", () => {
    expect(cleanRecipe({ ...soup, ingredients: [" "] })).toHaveProperty("error");
    expect(cleanRecipe({ ...soup, link: "javascript:alert(1)" })).toHaveProperty("error");
    expect(cleanProgram({ ...split, weeks: 99 })).toHaveProperty("error");
    expect(cleanProgram({ ...split, pattern: [[{ session: "gone" }]] })).toHaveProperty("error");
    const p = cleanProgram({ ...split, sessions: [{ id: "a", name: "Legs", moves: [{ ex: "constructor", name: "" }, { ex: "back-squat" }] }] }) as OwnProgram;
    expect(p.sessions[0].moves.map((m) => m.name)).toEqual(["Back squat"]);
    expect(ownKeys(p)).toHaveLength(8);
  });
});

describe("your own recipes and plans", () => {
  beforeEach(freshDB);
  it("are private until shared, then members can read, copy and report them", async () => {
    const a = await user("ann"), b = await user("bob"), admin = { ...b, role: "admin" } as PublicUser;
    const g = await addOwnGuide(a.id, { kind: "recipe", title: "Soup", data: soup });
    expect(await readOwnGuide(b, g.id, "recipe")).toBeNull();
    expect(await readOwnGuide(null, g.id, "recipe")).toBeNull();
    expect(await startFrom(b, "recipe", g.id)).toBeNull();
    await expect(updateOwnGuide(b.id, g.id, { title: "Mine now", data: soup })).rejects.toThrow("Not found");
    await expect(deleteOwnGuide(b.id, g.id)).rejects.toThrow("Not found");
    await updateOwnGuide(a.id, g.id, { title: "Soup", data: soup, shared: true });
    expect(await readOwnGuide(b, g.id, "recipe")).toMatchObject({ mine: false, title: "Soup" });
    expect(await readOwnGuide(null, g.id, "recipe")).toBe("login");
    expect((await startFrom(b, "recipe", g.id))?.data.basedOn).toMatch(/^Soup by @/);
    // A brand-new account isn't put in front of strangers yet.
    expect(await sharedGuides(b.id, "recipe")).toHaveLength(0);
    await real(a);
    expect(await sharedGuides(b.id, "recipe")).toHaveLength(1);
    expect(await sharedGuides("guest", "recipe")).toHaveLength(0);
    await reportOwnGuide(b.id, g.id, { kind: "copyright" });
    expect((await (await db()).query("select reason from user_reports"))[0].reason).toContain(`/food/recipes/${g.id}`);
    await expect(setGuideHidden(b, g.id, true)).rejects.toThrow("Admins only");
    await setGuideHidden(admin, g.id, true);
    expect(await readOwnGuide(b, g.id, "recipe")).toBeNull();
    expect(await readOwnGuide(a, g.id, "recipe")).toMatchObject({ mine: true, hidden: true });
    await setGuideHidden(admin, g.id, false);
    await setBlock(a.id, b.username!, true);
    expect(await readOwnGuide(b, g.id, "recipe")).toBeNull();
    expect(await sharedGuides(b.id, "recipe")).toHaveLength(0);
  });
  it("checks words only when they're shared, and photos always", async () => {
    const a = await user("ann");
    const bad = { ...soup, tips: "kill yourself" };
    await addOwnGuide(a.id, { kind: "recipe", title: "Private", data: bad });
    await expect(addOwnGuide(a.id, { kind: "recipe", title: "Shared", data: bad, shared: true })).rejects.toThrow();
    await expect(addOwnGuide(a.id, { kind: "recipe", title: "Pic", data: { ...soup, photo: "https://evil.example/x.jpg" } })).rejects.toThrow("photo");
    await expect(addOwnGuide(a.id, { kind: "recipe", title: "Pic", data: { ...soup, photo: "u/someoneelse/0123456789abcdef01234567.jpg" } })).rejects.toThrow("photo");
  });
  it("track a plan like the built-in programs, and stop when it's deleted", async () => {
    const a = await user("ann"), b = await user("bob");
    const g = await addOwnGuide(a.id, { kind: "program", title: "Split", data: split, shared: true });
    const id = ownPlanId(g.id);
    await saveCareerPlan(a.id, id, { done: ["w1-0", "w9-9", "nope"], notes: "60 kg" });
    await expect(saveCareerPlan(b.id, id, { done: [] })).rejects.toThrow("doesn't exist");
    const plan = (await listCareerPlans(a.id)).plans[id];
    expect(plan.done).toEqual(["w1-0"]);
    expect(plan.own).toMatchObject({ title: "Split", done: 1, total: 8, week: 1, weeks: 4, next: "Easy run" });
    await deleteOwnGuide(a.id, g.id);
    expect((await listCareerPlans(a.id)).plans).toEqual({});
  });
  it("come with your data and leave with your account", async () => {
    const a = await user("ann");
    await addOwnGuide(a.id, { kind: "recipe", title: "Soup", data: soup });
    await addEntry(a.id, { day: cityToday(), meal: "lunch", name: "Soup", kcal: 310 });
    const out = await exportMyData(a.id);
    expect(out.recipesAndPlans).toMatchObject([{ title: "Soup", kind: "recipe" }]);
    expect(out.foodDiary.entries).toMatchObject([{ name: "Soup", kcal: 310 }]);
    await deleteMyAccount(a.id);
    for (const t of ["own_guides", "food_entries", "food_settings"]) expect((await (await db()).query(`select count(*)::int as n from ${t}`))[0].n).toBe(0);
  });
  it("works before the database update", async () => {
    const a = await user("ann");
    for (const t of ["own_guides", "food_entries", "food_settings"]) await (await db()).query(`drop table ${t}`);
    expect(await myGuides(a.id, "recipe")).toEqual({ available: false, guides: [] });
    expect(await sharedGuides(a.id, "recipe")).toEqual([]);
    expect((await readDiary(a.id, cityToday())).available).toBe(false);
    expect((await listCareerPlans(a.id)).available).toBe(true);
    await expect(addOwnGuide(a.id, { kind: "recipe", title: "Soup", data: soup })).rejects.toThrow("switched on");
    expect((await exportMyData(a.id)).recipesAndPlans).toEqual([]);
  });
});

describe("food diary", () => {
  beforeEach(freshDB);
  it("keeps each person's days to themselves", async () => {
    const a = await user("ann"), b = await user("bob"), day = cityToday();
    const e = await addEntry(a.id, { day, meal: "lunch", name: "Soup", kcal: "310", protein: 12.34 });
    await addEntry(a.id, { day: addDays(day, -1), meal: "snack", name: "Apple" });
    expect(e).toMatchObject({ kcal: 310, protein: 12.3, day });
    const d = await readDiary(a.id, day);
    expect(d.entries).toHaveLength(1);
    expect(d.week.map((w) => w.n)).toEqual([0, 0, 0, 0, 0, 1, 1]);
    expect(d.recent.map((r) => r.name)).toEqual(["Apple", "Soup"]);
    expect((await readDiary(b.id, day)).entries).toHaveLength(0);
    await expect(updateEntry(b.id, e.id, { meal: "lunch", name: "x" })).rejects.toThrow("Not found");
    await deleteEntry(b.id, e.id);
    expect((await readDiary(a.id, day)).entries).toHaveLength(1);
    await expect(addEntry(a.id, { day: addDays(day, 5), meal: "lunch", name: "x" })).rejects.toThrow("day");
    await expect(addEntry(a.id, { day: "2026-02-31", meal: "lunch", name: "x" })).rejects.toThrow("day");
    expect(diaryDay("nonsense")).toBe(day);
    await clearDiary(a.id);
    expect((await readDiary(a.id, day)).entries).toHaveLength(0);
  });
  it("never picks a number for you and won't track toward a very low one", async () => {
    const a = await user("ann");
    expect((await readDiary(a.id, cityToday())).settings).toBeNull();
    expect(cleanSettings({})).toEqual({ numbers: true, macros: false, goal: null, targets: NO_TARGETS });
    expect(cleanSettings({ goal: "800" })).toHaveProperty("error");
    await expect(saveFoodSettings(a.id, { goal: 1199 })).rejects.toThrow("doctor or dietitian");
    expect(await saveFoodSettings(a.id, { goal: 2100, macros: true })).toEqual({ numbers: true, macros: true, goal: 2100, targets: NO_TARGETS });
    expect((await saveFoodSettings(a.id, { numbers: false })).numbers).toBe(false);
  });
  it("keeps daily macro targets, and holds the three together to the same lowest number", async () => {
    const a = await user("ann"), day = cityToday();
    await saveFoodSettings(a.id, { macros: true, targets: { protein: "150", carbs: 220, fat: "" } });
    const d = await readDiary(a.id, day);
    expect(d.canTarget).toBe(true);
    expect(d.settings).toMatchObject({ macros: true, targets: { protein: 150, carbs: 220, fat: null } });
    expect(cleanSettings({ targets: { protein: 80, carbs: 60, fat: 20 } })).toHaveProperty("error", expect.stringContaining("740"));
    expect(cleanSettings({ targets: { protein: 0 } })).toHaveProperty("error");
    expect(cleanSettings({ targets: { fat: "lots" } })).toHaveProperty("error");
  });
  it("adds up macros for each day and averages finished days that have them", async () => {
    const a = await user("ann"), today = cityToday(), back = (n: number) => addDays(today, -n);
    await addEntry(a.id, { day: back(2), meal: "lunch", name: "Chicken", kcal: 300, protein: 50.4, carbs: 0, fat: 10 });
    await addEntry(a.id, { day: back(2), meal: "lunch", name: "Rice", kcal: 200, protein: 4, carbs: 45 });
    await addEntry(a.id, { day: back(1), meal: "lunch", name: "Toast", kcal: 100, protein: 6, carbs: 15, fat: 2 });
    await addEntry(a.id, { day: back(3), meal: "lunch", name: "Something" });
    await addEntry(a.id, { day: today, meal: "lunch", name: "Egg", kcal: 70, protein: 6, carbs: 0, fat: 5 });
    const { week } = await readDiary(a.id, today);
    expect(week[4]).toEqual({ day: back(2), n: 2, kcal: 500, protein: 54, carbs: 45, fat: 10, counted: 2 });
    expect(averageDay(week, today)).toEqual({ days: 2, kcal: 300, protein: 30, carbs: 30, fat: 6 });
    expect(averageDay([], today)).toBeNull();
  });
  it("works out calories from the grams only when they're left blank", () => {
    expect(withKcal({ kcal: "", protein: "30", carbs: "40", fat: "10" }).kcal).toBe(370);
    expect(withKcal({ kcal: "0", protein: "30" }).kcal).toBe("0");
    expect(withKcal({ kcal: "", protein: "", carbs: "", fat: "" }).kcal).toBeNull();
  });
  it("still logs and saves macros before the targets update has run", async () => {
    const a = await user("ann");
    await (await db()).query("alter table food_settings drop column protein_goal, drop column carbs_goal, drop column fat_goal");
    expect(await saveFoodSettings(a.id, { macros: true, goal: 2000 })).toMatchObject({ macros: true, goal: 2000 });
    const d = await readDiary(a.id, cityToday());
    expect(d).toMatchObject({ available: true, canTarget: false, settings: { macros: true, goal: 2000, targets: NO_TARGETS } });
    await expect(saveFoodSettings(a.id, { macros: true, targets: { protein: 100 } })).rejects.toThrow("switched on");
  });
  it("finds everyday foods first", () => {
    const first = (q: string) => searchFoods(q)[0]?.name;
    expect(["banana", "bananas", "eggs", "white rice", "chicken breast", "oatmeal", "olive oil", "pizza", "coffee", "beer", "avocado", "tomatoes"].map(first))
      .toEqual(["Banana", "Banana", expect.stringMatching(/^Eggs?,/), "White rice, cooked", expect.stringMatching(/^Chicken breast/), "Oatmeal, cooked with water", "Olive oil", expect.stringMatching(/^Pizza/), "Coffee, black", "Beer", "Avocado", "Tomato"]);
    expect(searchFoods("a")).toEqual([]);
    expect(searchFoods("zzzqqq")).toEqual([]);
    const b = searchFoods("banana")[0];
    expect(portionOf(b, b.portions[0].grams)).toEqual({ kcal: 105, protein: 1.3, carbs: 26.9, fat: 0.4 });
  });
});

describe("on the Life Board", () => {
  beforeEach(freshDB);
  const soup = { title: "Soup", data: { ingredients: ["1 onion"], method: ["Cook it"], time: "20 min", serves: 2 } };
  it("puts your own recipe on your board, keeps it up to date and takes it off when it's deleted", async () => {
    const a = await user("ann"), b = await user("bob");
    const g = await addOwnGuide(a.id, { kind: "recipe", ...soup });
    const p = await addPiece(a.id, { kind: "recipe", section: "food", data: { guideId: g.id, title: "Made up", facts: "Made up" } });
    expect(p.data).toEqual({ guideId: g.id, title: "Soup", photo: null, facts: "20 min · Serves 2" });
    expect((await addPiece(a.id, { kind: "recipe", section: "food", data: { guideId: g.id } })).id).toBe(p.id);
    await updateOwnGuide(a.id, g.id, { ...soup, title: "Better soup" });
    expect((await listPieces(a.id, null)).pieces[0].data).toMatchObject({ title: "Better soup" });
    await expect(addPiece(b.id, { kind: "recipe", data: { guideId: g.id } })).rejects.toThrow("isn't one of yours");
    await expect(addPiece(a.id, { kind: "program", data: { guideId: g.id } })).rejects.toThrow("isn't one of yours");
    await deleteOwnGuide(a.id, g.id);
    expect((await listPieces(a.id, null)).pieces).toEqual([]);
  });
});
