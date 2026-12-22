import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { addReflection, getFeed, recordFeedback, saveToBoard, savePreferences, signup } from "@/lib/services";
import { EXPLORATION_EVERY } from "@/lib/recommend";

const rank = (feed: Awaited<ReturnType<typeof getFeed>>, id: string) => feed.findIndex((r) => r.activity.id === id);
const avgRank = (feed: Awaited<ReturnType<typeof getFeed>>, cat: string) => {
  const idx = feed.map((r, i) => (r.activity.category === cat ? i : -1)).filter((i) => i >= 0);
  return idx.reduce((a, b) => a + b, 0) / idx.length;
};

describe("recommendations", () => {
  beforeEach(freshDB);

  it("onboarding interests move those categories up", async () => {
    const u = await signup({ email: "r1@test.dev", name: "R", password: "test-pass-1" });
    const before = avgRank(await getFeed(u.id), "creative");
    await savePreferences(u.id, { interests: ["creative"], onboarded: true });
    const after = avgRank(await getFeed(u.id), "creative");
    expect(after).toBeLessThan(before);
  });

  it("budget preference pushes expensive items down", async () => {
    const u = await signup({ email: "r2@test.dev", name: "R", password: "test-pass-1" });
    await savePreferences(u.id, { budget: "free" });
    const feed = await getFeed(u.id);
    const top = feed.slice(0, 8).filter((r) => r.slot !== "surprise");
    expect(top.every((r) => r.activity.costTier <= 1)).toBe(true);
  });

  it("feedback changes recommendations: liking cars surfaces adjacent restoration/model content", async () => {
    const u = await signup({ email: "r3@test.dev", name: "R", password: "test-pass-1" });
    await savePreferences(u.id, { interests: ["movement"] });
    // Compare scores, not positions: positions also depend on which slot is a surprise pick.
    const score = async () => (await getFeed(u.id)).find((r) => r.activity.id === "act_018")!.score; // scale-model car build
    const before = await score();
    await recordFeedback(u.id, "act_019", "want_to_try"); // classic car show
    await recordFeedback(u.id, "act_022", "interested"); // restore a bike
    expect(await score()).toBeGreaterThan(before + 0.5);
  });

  it("Not for Me down-weights the whole category", async () => {
    const u = await signup({ email: "r4@test.dev", name: "R", password: "test-pass-1" });
    // Other career items (not the ones rejected) should score lower afterwards.
    const careerScore = async () => (await getFeed(u.id)).filter((r) => ["act_039", "act_040"].includes(r.activity.id)).reduce((s, r) => s + r.score, 0);
    const before = await careerScore();
    await recordFeedback(u.id, "act_037", "not_for_me");
    await recordFeedback(u.id, "act_038", "not_for_me");
    expect(await careerScore()).toBeLessThan(before - 0.5);
  });

  it("a happy reflection boosts related content", async () => {
    const u = await signup({ email: "r5@test.dev", name: "R", password: "test-pass-1" });
    const item = await saveToBoard(u.id, "act_001", "planning"); // pasta class
    const score = async () => (await getFeed(u.id)).find((r) => r.activity.id === "act_015")!.score; // woodworking (shares hands-on, class)
    const before = await score();
    await addReflection(u.id, { boardItemId: item.id, enjoyment: 5, wouldDoAgain: true, text: "Loved it" });
    expect(await score()).toBeGreaterThan(before + 0.5);
  });

  it("includes exploration picks outside stated interests, with a plain-language reason", async () => {
    const u = await signup({ email: "r6@test.dev", name: "R", password: "test-pass-1" });
    await savePreferences(u.id, { interests: ["food"] });
    const feed = await getFeed(u.id);
    const surprise = feed[EXPLORATION_EVERY - 1];
    expect(surprise.slot).toBe("surprise");
    expect(surprise.activity.category).not.toBe("food");
    expect(feed.every((r) => r.reasons.length > 0)).toBe(true);
  });

  it("items already on the board don't reappear in the feed", async () => {
    const u = await signup({ email: "r7@test.dev", name: "R", password: "test-pass-1" });
    await saveToBoard(u.id, "act_002");
    expect(rank(await getFeed(u.id), "act_002")).toBe(-1);
  });
});

describe("explanations", () => {
  it("never explains a match with a filler word like 'the'", async () => {
    const { scoreActivity } = await import("@/lib/recommend");
    const prefs = { interests: [], learned: {}, curiousAbout: "I want to try the outdoors and the river", typicalDay: "work, then the gym", budget: "any", onboarded: true } as never;
    const a = { id: "x", title: "Walk the Thames Valley Parkway", category: "movement", tags: ["outdoors", "the"], costTier: 0, energy: "low", social: "either", createdAt: new Date().toISOString(), quality: 0.5 } as never;
    const { reasons } = scoreActivity(a, prefs);
    expect(reasons.join(" ")).not.toMatch(/"the"/);
    expect(reasons.join(" ")).toMatch(/"outdoors"/);
  });
});
