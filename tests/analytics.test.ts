import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { adminAnalytics } from "@/lib/analytics";
import { buildFeed, explorationEvery, EXPLORATION_EVERY, defaultPreferences } from "@/lib/recommend";
import {
  addReflection, allPublished, deleteMyAccount, exportMyData, getFeed, getPreferences, recordClientEvents, recordFeedback,
  recordView, resetLearning, saveToBoard, savePreferences, signup, updateBoardItem,
} from "@/lib/services";

const adminId = async () => (await (await db()).query("select id from users where role = 'admin'"))[0].id as string;
const events = async (userId: string) => (await db()).query("select type, activity_id, slot from events where user_id = $1 order by created_at", [userId]);

describe("analytics events", () => {
  beforeEach(freshDB);

  it("records views, taps, saves, plans, tries and reflections, and admins see the funnel", async () => {
    const u = await signup({ email: "a1@test.dev", name: "A", password: "test-pass-1" });
    await recordClientEvents(u.id, [{ type: "impression", activityId: "act_001", slot: "surprise" }]);
    await recordView(u.id, "act_001");
    const item = await saveToBoard(u.id, "act_001");
    await updateBoardItem(u.id, item.id, { state: "planning" });
    await addReflection(u.id, { boardItemId: item.id, enjoyment: 5, wouldDoAgain: true, text: "Great" });
    await recordFeedback(u.id, "act_002", "not_for_me");

    const ev = await events(u.id);
    expect(ev.map((e) => e.type)).toEqual(["impression", "view", "save", "plan", "reflect", "not_for_me"]);
    // Actions inherit the slot of the card they came from.
    expect(ev.find((e) => e.type === "view")!.slot).toBe("surprise");

    const a = await adminAnalytics(await adminId());
    if (!a.ready) throw new Error("not ready");
    expect(a.funnel).toMatchObject({ shown: 1, opened: 1, saved: 1, planned: 1, tried: 1 });
    expect(a.people.testers).toBe(1);
    expect(a.slots.find((s) => s.slot === "surprise")).toMatchObject({ shown: 1, engaged: 1, saved: 1 });
    expect(a.exploration.triedAnything).toBe(1);
  });

  it("only admins can see analytics", async () => {
    const u = await signup({ email: "a2@test.dev", name: "A", password: "test-pass-1" });
    await expect(adminAnalytics(u.id)).rejects.toThrow(/Admins only/);
  });

  it("the browser can only send impressions and link taps, for real activities, without duplicates", async () => {
    const u = await signup({ email: "a3@test.dev", name: "A", password: "test-pass-1" });
    const r = await recordClientEvents(u.id, [
      { type: "impression", activityId: "act_003" },
      { type: "impression", activityId: "act_003" },
      { type: "tried", activityId: "act_003" },
      { type: "impression", activityId: "nope" },
      { type: "outbound", activityId: "act_004" },
    ]);
    expect(r.recorded).toBe(2);
    await recordClientEvents(u.id, [{ type: "impression", activityId: "act_003" }]);
    expect((await events(u.id)).map((e) => e.type)).toEqual(["impression", "outbound"]);
  });

  it("events are in the data export and are deleted with the account or a reset", async () => {
    const u = await signup({ email: "a4@test.dev", name: "A", password: "test-pass-1" });
    await recordView(u.id, "act_001");
    expect((await exportMyData(u.id)).activityLog).toHaveLength(1);
    await resetLearning(u.id);
    expect(await events(u.id)).toHaveLength(0);
    await recordView(u.id, "act_001");
    await deleteMyAccount(u.id);
    expect(await events(u.id)).toHaveLength(0);
  });
});

describe("recommendations learn from behaviour", () => {
  beforeEach(freshDB);

  it("opening, saving and planning nudge that area up (only the first view counts)", async () => {
    const u = await signup({ email: "b1@test.dev", name: "B", password: "test-pass-1" });
    await recordView(u.id, "act_037");
    const once = (await getPreferences(u.id)).learned["cat:career"];
    await recordView(u.id, "act_037");
    expect((await getPreferences(u.id)).learned["cat:career"]).toBe(once);
    const item = await saveToBoard(u.id, "act_038");
    await updateBoardItem(u.id, item.id, { state: "planning" });
    expect((await getPreferences(u.id)).learned["cat:career"]).toBeGreaterThan(once + 0.8);
  });

  it("cards shown many times without a reaction ease back", async () => {
    const u = await signup({ email: "b2@test.dev", name: "B", password: "test-pass-1" });
    const score = async () => (await getFeed(u.id)).find((r) => r.activity.id === "act_010")!.score;
    const before = await score();
    // Simulate the card being shown on six different visits.
    for (let i = 0; i < 6; i++) await (await db()).query("insert into events (id,user_id,type,activity_id,slot) values ($1,$2,'impression','act_010','familiar')", [`e${i}`, u.id]);
    expect(await score()).toBeLessThan(before - 0.9);
  });

  it("suggests adjacent ideas from things you've tried, and says why", async () => {
    const u = await signup({ email: "b3@test.dev", name: "B", password: "test-pass-1" });
    await savePreferences(u.id, { interests: ["movement"], onboarded: true });
    const item = await saveToBoard(u.id, "act_001", "planning"); // pasta class (food)
    await addReflection(u.id, { boardItemId: item.id, enjoyment: 5, wouldDoAgain: true, text: "" });
    const feed = await getFeed(u.id);
    const adj = feed.filter((r) => r.slot === "adjacent");
    expect(adj.length).toBeGreaterThan(0);
    expect(adj.some((r) => r.reasons[0].includes("Because you tried"))).toBe(true);
    expect(feed[2].slot).toBe("adjacent");
  });

  it("avoids three of the same area in a row near the top", async () => {
    const u = await signup({ email: "b4@test.dev", name: "B", password: "test-pass-1" });
    await savePreferences(u.id, { interests: ["food"], onboarded: true });
    const cats = (await getFeed(u.id)).slice(0, 12).map((r) => r.activity.category);
    for (let i = 2; i < cats.length; i++) expect(cats[i] === cats[i - 1] && cats[i] === cats[i - 2]).toBe(false);
  });
});

describe("exploration adapts to the person", () => {
  it("stays at the default until there is enough history", () => {
    expect(explorationEvery()).toBe(EXPLORATION_EVERY);
    expect(explorationEvery({ surprise: { shown: 3, engaged: 3 }, other: { shown: 30, engaged: 1 } })).toBe(EXPLORATION_EVERY);
  });

  it("shows more surprises to people who engage with them, fewer to people who skip them, within limits", () => {
    expect(explorationEvery({ surprise: { shown: 20, engaged: 10 }, other: { shown: 60, engaged: 6 } })).toBe(3);
    expect(explorationEvery({ surprise: { shown: 20, engaged: 0 }, other: { shown: 60, engaged: 30 } })).toBe(6);
  });

  it("the feed follows the adapted rate", async () => {
    await freshDB();
    const activities = await allPublished();
    const prefs = { ...defaultPreferences("x"), interests: ["food" as const] };
    const feed = buildFeed({ activities, prefs, feedback: [], board: [], slotStats: { surprise: { shown: 20, engaged: 0 }, other: { shown: 60, engaged: 30 } } });
    expect(feed[5].slot).toBe("surprise");
    expect(feed[3].slot).not.toBe("surprise");
  });
});
