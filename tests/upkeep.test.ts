import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/feeds", () => ({ refreshSources: vi.fn(async () => []) }));
vi.mock("@/lib/eventImages", () => ({ fillEventImages: vi.fn(async () => ({})) }));
import { readFileSync } from "node:fs";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { refreshSources } from "@/lib/feeds";
import { getFeed, getPreferences, signup } from "@/lib/services";
import { runUpkeep, runUpkeepIfDue } from "@/lib/upkeep";
import { weeklyPick } from "@/lib/weeklyPick";
import { isSoldOut } from "@/lib/cityEvents";
import { inSeason } from "@/lib/season";

beforeEach(async () => { await freshDB(); vi.mocked(refreshSources).mockClear(); });
const person = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });

describe("twice-daily upkeep", () => {
  it("runs once every 12 hours and deletes what the privacy policy says it does", async () => {
    const u = await person("Una"), d = await db();
    const add = (card: string, days: number) => d.query(`insert into swipe_seen (user_id, card, mix, yes, created_at) values ($1,$2,'all',true, now() - interval '${days} days')`, [u.id, card]);
    await add("activity:old", 91);
    await add("activity:new", 10);
    await d.query("insert into rate_limits (key, count, resets_at) values ('gone', 1, now() - interval '1 hour')");
    expect(await runUpkeepIfDue()).toBe(true);
    expect((await d.query("select card from swipe_seen")).map((r) => r.card)).toEqual(["activity:new"]);
    expect(await d.query("select 1 from rate_limits where key = 'gone'")).toHaveLength(0);
    expect(await runUpkeepIfDue()).toBe(false);
    await d.query("update app_state set updated_at = now() - interval '13 hours' where key = 'upkeep'");
    expect(await runUpkeepIfDue()).toBe(true);
    expect(refreshSources).toHaveBeenCalledTimes(2);
  });
  it("never runs twice at once", async () => {
    const ran = await Promise.all([runUpkeepIfDue(), runUpkeepIfDue(), runUpkeepIfDue()]);
    expect(ran.filter(Boolean)).toHaveLength(1);
    expect(await runUpkeep()).toHaveProperty("skipped");
    expect(refreshSources).toHaveBeenCalledTimes(1);
  });
  it("still deletes when an events website is down", async () => {
    vi.mocked(refreshSources).mockRejectedValueOnce(new Error("down"));
    const d = await db();
    await d.query("insert into rate_limits (key, count, resets_at) values ('gone', 1, now() - interval '1 hour')");
    await expect(runUpkeepIfDue()).rejects.toThrow("down");
    expect(await d.query("select 1 from rate_limits where key = 'gone'")).toHaveLength(0);
  });
});

describe("your first of the week", () => {
  it("stays the same whatever order the feed is in, and changes with the week", async () => {
    const u = await person("Wes");
    const prefs = { ...(await getPreferences(u.id)), interests: ["food" as const, "movement" as const] };
    const feed = await getFeed(u.id, "london");
    const one = weeklyPick(feed, prefs, "2026-12-21")!;
    expect(one).toBeTruthy();
    expect(weeklyPick([...feed].reverse(), prefs, "2026-12-21")!.activity.id).toBe(one.activity.id);
    const later = ["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18"].map((w) => weeklyPick(feed, prefs, w)!.activity.id);
    expect(new Set(later).size).toBeGreaterThan(1);
  });
});

it("the privacy policy names YouTube on swipe cards, not on Home", () => {
  const s = readFileSync("app/privacy/page.tsx", "utf8");
  expect(s).toMatch(/Official videos on some swipe cards/);
  expect(s).not.toMatch(/videos on Home|On Home the player/);
  expect(s).toMatch(/Cards you swipe, alone or with friends/);
});

it("knows when a festival is on, from a single month or a range", () => {
  const on = (timeText: string, month: number) => inSeason({ timeText, tags: [] }, month);
  expect([on("Late July", 11), on("Late July", 6), on("Mid-July", 6), on("August", 11)]).toEqual([false, true, true, false]);
  expect([on("July to the August long weekend", 7), on("Late Nov–early Jan", 11), on("Late Nov–early Jan", 6)]).toEqual([true, true, false]);
  expect([on("Hours: 11:30am to 9pm · Dec 25 closed", 6), on("Market hours vary", 6), on("Your pace", 6)]).toEqual([true, true, true]);
});
it("sold-out shows aren't suggested", () => {
  expect(isSoldOut({ title: "BritRock!", priceText: "Sold out" })).toBe(true);
  expect(isSoldOut({ title: "William Prince (sold out)", priceText: "" })).toBe(true);
  expect(isSoldOut({ title: "Out and about", priceText: "$20" })).toBe(false);
});
it("a few rec leagues at most in someone's ideas: a season is a commitment", async () => {
  const u = await person("Lee");
  expect((await getFeed(u.id, "toronto")).filter((r) => /lg_/.test(r.activity.id)).length).toBeLessThanOrEqual(6);
});
