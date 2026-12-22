import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup, getActivity } from "@/lib/services";
import { listCareerPlans, saveCareerPlan } from "@/lib/plans";
import { guideFor } from "@/lib/guides";
import { BIZ_GROUPS, HUSTLES, RULES, hustleByPlanId, hustleKeys, hustleProgress, localFor, planId } from "@/lib/hustles";
import { LOCAL } from "@/lib/hustles/local";
import { careerById } from "@/lib/careers/data";

const EMOJI = /\p{Extended_Pictographic}/u;

describe("side hustles content", () => {
  it("has unique ids, real links and no emojis", () => {
    const ids = HUSTLES.map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const h of HUSTLES) {
      expect(h.phases.length).toBeGreaterThanOrEqual(2);
      expect(h.reality.length).toBeGreaterThan(0);
      expect(h.resources.length).toBeGreaterThan(0);
      for (const r of h.rules) expect(RULES[r]).toBeTruthy();
      const links = [...h.resources, ...h.phases.flatMap((p) => p.steps.flatMap((s) => (s.link ? [s.link] : [])))];
      for (const l of links) expect(l.url).toMatch(/^https:\/\//);
      expect(JSON.stringify(h)).not.toMatch(EMOJI);
    }
    for (const list of Object.values(LOCAL)) for (const spots of Object.values(list.byCity)) for (const s of spots!) expect(s.url).toMatch(/^https:\/\//);
  });

  it("only points to guides that exist", () => {
    for (const h of HUSTLES) for (const r of h.related ?? []) expect(guideFor(r), `${h.id} -> ${r}`).toBeTruthy();
    for (const id of Object.keys(BIZ_GROUPS)) expect(guideFor(id), id).toBeTruthy();
  });

  it("shows local places for both cities where they exist", () => {
    const scrap = HUSTLES.find((h) => h.id === "scrap-metal")!;
    expect(localFor(scrap, "london")[0].spots.length).toBeGreaterThan(0);
    expect(localFor(scrap, "toronto")[0].spots.length).toBeGreaterThan(0);
  });
});

describe("side hustle roadmaps", () => {
  beforeEach(freshDB);

  it("save to the account next to career roadmaps, with only real step keys", async () => {
    const a = await signup({ email: "h1@test.dev", name: "A", password: "test-pass-1" });
    const h = HUSTLES[0];
    const keys = hustleKeys(h);
    const saved = await saveCareerPlan(a.id, planId(h), { targetDate: "2027-03-01", done: [keys[0], "bogus", keys[1]] });
    expect(saved.done).toEqual([keys[0], keys[1]]);
    await saveCareerPlan(a.id, "lawyer", {});
    const list = await listCareerPlans(a.id);
    expect(Object.keys(list.plans).sort()).toEqual([planId(h), "lawyer"].sort());
    // Career pages only see careers; the Life Board finds the hustle by its plan id.
    expect(careerById(planId(h))).toBeUndefined();
    expect(hustleByPlanId(planId(h))?.id).toBe(h.id);
    expect(hustleProgress(h, list.plans[planId(h)].done).done).toBe(2);
    await expect(saveCareerPlan(a.id, "hustle-not-real", {})).rejects.toThrow();
  });

  it("each hustle is a guide activity that can be saved to the Life Board", async () => {
    const a = await signup({ email: "h2@test.dev", name: "A", password: "test-pass-1" });
    const act = await getActivity(`gd_hustle-${HUSTLES[0].id}`, a.id);
    expect(act?.title).toBe(HUSTLES[0].title);
  });
});

describe("hustle descriptions", () => {
  it("every hustle has a normal week, who it suits and who should skip it", async () => {
    const { HUSTLES } = await import("../lib/hustles");
    const { HUSTLE_LIFE } = await import("../lib/hustles/life");
    for (const h of HUSTLES) {
      const l = HUSTLE_LIFE[h.id];
      expect(l, h.id).toBeTruthy();
      expect(l.week.length, h.id).toBeGreaterThan(150);
      expect(l.fit.length, h.id).toBeGreaterThan(0);
      expect(l.skip.length, h.id).toBeGreaterThan(0);
      expect(/\p{Extended_Pictographic}/u.test(JSON.stringify(l)), h.id).toBe(false);
    }
    expect(Object.keys(HUSTLE_LIFE).length).toBe(HUSTLES.length);
  });
});

describe("guide refresh", () => {
  it("shows the current guide photo and text over an old database row", async () => {
    const { refineGuide, guideActivities } = await import("../lib/guides");
    const g = guideActivities().find((a) => a.id === "gd_biz-pet-care")!;
    const stale = { ...g, summary: "old", media: { ...g.media, url: "https://example.com/old.jpg" } };
    const fresh = refineGuide(stale);
    expect(fresh.summary).toBe(g.summary);
    expect(fresh.media.url).toContain("1782218948504-2fe2efd680a7");
  });
});
