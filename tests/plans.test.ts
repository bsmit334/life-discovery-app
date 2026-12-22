import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { addGoal, deleteGoal, listCareerPlans, listGoals, saveCareerPlan, updateGoal, deleteCareerPlan } from "@/lib/plans";
import { careerById } from "@/lib/careers/data";
import { progress, roadmap } from "@/lib/careers/roadmap";

describe("career roadmaps", () => {
  beforeEach(freshDB);

  it("builds phases from a career and the type you pick", () => {
    const c = careerById("physician")!;
    const plain = roadmap(c, null).map((p) => p.id);
    expect(plain).toEqual(["explore", "qualify", "breakin", "act", "specialize", "level"].filter((id) => (plain as string[]).includes(id)));
    const withType = roadmap(c, "cardiology");
    const spec = withType.find((p) => p.id === "specialize")!;
    expect(spec.items.length).toBe(1);
    expect(spec.items[0].key).toBe("spec-cardiology");
  });

  it("saves to the account, keeps only real step keys, and stays private", async () => {
    const a = await signup({ email: "p1@test.dev", name: "A", password: "test-pass-1" });
    const b = await signup({ email: "p2@test.dev", name: "B", password: "test-pass-1" });
    const saved = await saveCareerPlan(a.id, "lawyer", { specialtyId: "tax", targetDate: "2030-09-01", done: ["try-0", "step-0", "bogus", "step-0"] });
    expect(saved.done).toEqual(["try-0", "step-0"]);
    expect(saved.specialtyId).toBe("tax");
    const again = await saveCareerPlan(a.id, "lawyer", { ...saved, specialtyId: "not-a-type", targetDate: "soon" });
    expect(again.specialtyId).toBeNull();
    expect(again.targetDate).toBeNull();
    await expect(saveCareerPlan(a.id, "astronaut-wizard", {})).rejects.toThrow();

    const mine = await listCareerPlans(a.id);
    expect(mine.available).toBe(true);
    expect(Object.keys(mine.plans)).toEqual(["lawyer"]);
    expect((await listCareerPlans(b.id)).plans).toEqual({});
    expect(progress(careerById("lawyer")!, mine.plans.lawyer).done).toBe(2);

    await deleteCareerPlan(b.id, "lawyer"); // someone else's delete does nothing
    expect(Object.keys((await listCareerPlans(a.id)).plans)).toEqual(["lawyer"]);
  });
});

describe("vision and goals", () => {
  beforeEach(freshDB);

  it("adds, updates and deletes your own goals only", async () => {
    const a = await signup({ email: "g1@test.dev", name: "A", password: "test-pass-1" });
    const b = await signup({ email: "g2@test.dev", name: "B", password: "test-pass-1" });
    const g = await addGoal(a.id, { kind: "short", title: "  Run a 5K  ", area: "health", targetDate: "2027-06-01" });
    expect(g).toMatchObject({ kind: "short", title: "Run a 5K", area: "health", targetDate: "2027-06-01", done: false });
    await addGoal(a.id, { kind: "vision", area: "home", title: "A small place near the river" });
    await expect(addGoal(a.id, { kind: "nope", title: "x" })).rejects.toThrow();
    await expect(addGoal(a.id, { kind: "long", title: "   " })).rejects.toThrow();
    await expect(addGoal(a.id, { kind: "inspiration", title: "x", url: "javascript:alert(1)" })).rejects.toThrow();

    expect((await updateGoal(a.id, g.id, { done: true })).done).toBe(true);
    await expect(updateGoal(b.id, g.id, { title: "hijack" })).rejects.toThrow();
    await expect(deleteGoal(b.id, g.id)).rejects.toThrow();
    expect((await listGoals(b.id)).goals).toEqual([]);
    expect((await listGoals(a.id)).goals.length).toBe(2);

    const exp = await exportMyData(a.id);
    expect(exp.goals.length).toBe(2);
    await saveCareerPlan(a.id, "pilot", {});
    expect(Object.keys((await exportMyData(a.id)).careerPlans)).toEqual(["pilot"]);

    await deleteMyAccount(a.id);
    const d = await db();
    expect((await d.query("select count(*)::int as n from life_goals where user_id = $1", [a.id]))[0].n).toBe(0);
    expect((await d.query("select count(*)::int as n from career_plans where user_id = $1", [a.id]))[0].n).toBe(0);
  });

  it("reports unavailable instead of failing when the tables aren't there yet", async () => {
    const a = await signup({ email: "g3@test.dev", name: "A", password: "test-pass-1" });
    const d = await db();
    await d.query("drop table life_goals");
    await d.query("drop table career_plans");
    expect(await listGoals(a.id)).toEqual({ available: false, goals: [] });
    expect(await listCareerPlans(a.id)).toEqual({ available: false, plans: {} });
    await expect(saveCareerPlan(a.id, "pilot", {})).rejects.toThrow(/switched on/);
    expect((await exportMyData(a.id)).goals).toEqual([]);
  });
});
