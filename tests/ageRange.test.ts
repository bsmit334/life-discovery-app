import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { AGE_RANGES, ageNudge, cleanAgeRange, MAX_NUDGE } from "@/lib/ageRange";
import { db } from "@/lib/db";
import { defaultPreferences, scoreActivity } from "@/lib/recommend";
import { exportMyData, getFeed, getPreferences, learnSignal, resetLearning, savePreferences, signup } from "@/lib/services";

describe("an age range someone chose to share", () => {
  let id = "";
  beforeAll(async () => { await freshDB(); id = (await signup({ email: "age@test.dev", name: "Age", password: "test-pass-1" })).id; });

  it("is off until picked, and can be cleared", async () => {
    expect((await getPreferences(id)).ageRange).toBeNull();
    expect((await savePreferences(id, { ageRange: "55+" })).ageRange).toBe("55+");
    expect((await savePreferences(id, { ageRange: "12" as never })).ageRange).toBe("55+");
    await savePreferences(id, { interests: ["food"] });
    await learnSignal(id, (await getFeed(id))[0].activity.id, "view");
    await resetLearning(id);
    expect((await getPreferences(id)).ageRange).toBe("55+");
    expect((await exportMyData(id)).preferences?.ageRange).toBe("55+");
    expect((await savePreferences(id, { ageRange: null })).ageRange).toBeNull();
    expect([cleanAgeRange(""), cleanAgeRange("nope"), cleanAgeRange(undefined)]).toEqual([null, undefined, undefined]);
  });

  it("never hides anything, and never lowers a score", async () => {
    await savePreferences(id, { interests: [], ageRange: null });
    const all = (await getFeed(id)).map((r) => r.activity);
    const ids = all.map((a) => a.id).sort();
    const base = defaultPreferences(id);
    for (const { v } of AGE_RANGES) {
      await savePreferences(id, { ageRange: v });
      expect((await getFeed(id)).map((r) => r.activity.id).sort()).toEqual(ids);
      let lifted = 0;
      for (const a of all) {
        const by = scoreActivity(a, { ...base, ageRange: v }, 0).score - scoreActivity(a, base, 0).score;
        expect(by).toBeGreaterThanOrEqual(0);
        expect(by).toBeLessThanOrEqual(MAX_NUDGE + 1e-9);
        if (a.category === "career" || a.category === "learning") expect(by).toBe(0);
        if (by > 0) lifted++;
      }
      expect(lifted).toBeGreaterThan(10);
    }
  });

  it("counts for less than one saved topic, and shrinks as Lively learns", () => {
    const at = (learned: Record<string, number>) => ageNudge(["games"], "collecting", { ageRange: "55+", learned });
    expect(at({})).toBe(MAX_NUDGE);
    expect(at({ "topic:climbing": 0.8 })).toBeLessThan(0.25);
    expect(at({ "topic:climbing": 3, "topic:livemusic": 3 })).toBeLessThan(0.06);
    expect(at({ "topic:games": -0.15 })).toBe(0);
    expect(ageNudge(["games"], "collecting", { learned: {} })).toBe(0);
  });

  it("says so when it's the only reason", async () => {
    const a = (await getFeed(id)).map((r) => r.activity).find((x) => x.id === "idea_euchre")!;
    const p = { ...defaultPreferences(id), ageRange: "55+" as const };
    expect(scoreActivity(a, p).reasons).toEqual(["A small nudge from the age range you shared"]);
    expect(scoreActivity(a, { ...p, interests: [a.category] }).reasons.join()).not.toMatch(/age/);
  });

  it("works before the database update runs", async () => {
    await (await db()).query("alter table preferences drop column age_range");
    const p = await savePreferences(id, { interests: ["creative"], ageRange: "55+" });
    expect(p.interests).toEqual(["creative"]);
    expect("ageRange" in (await getPreferences(id))).toBe(false);
    expect((await getFeed(id)).length).toBeGreaterThan(100);
  });
});
