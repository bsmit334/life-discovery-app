import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { bottomLevel, cleanBudget, daysIn, meets, minutesIn, moneyIn, rangeOf, rangeText, readRange, sayRange, topLevel } from "@/lib/ownRange";
import { affords, parseAnswers, windowFor } from "@/lib/guide";
import { getFeed, getPreferences, savePreferences, signup } from "@/lib/services";
import { planNight } from "@/lib/nightOut";
import { kmOf, NO_PICKS, picksFromParams, picksToParams } from "@/lib/mapFilters";
import { matchPrograms, PROGRAMS } from "@/lib/programs";
import { BIG_TRIPS } from "@/lib/guides/travel";
import { RECIPES } from "@/lib/guides/recipes";
import { addDays, cityToday } from "@/lib/going";

describe("ranges people set", () => {
  it("takes one box, both, or both the wrong way round", () => {
    expect(rangeOf("20", "60")).toEqual({ min: 20, max: 60 });
    expect(rangeOf("60", "$20")).toEqual({ min: 20, max: 60 });
    expect(rangeOf("20", "")).toEqual({ min: 20, max: null });
    expect(rangeOf("", "3")).toEqual({ min: 0, max: 3 });
    expect(rangeOf("", "")).toBeNull();
    expect(rangeOf("abc", "")).toBeNull();
    for (const t of ["20-60", "20+", "0-3", "0.5-1.5"]) expect(rangeText(readRange(t))).toBe(t);
    expect(readRange("lots")).toBeNull();
  });
  it("says them in plain words", () => {
    expect(sayRange({ min: 1000, max: 2000 }, "$")).toBe("$1,000 to $2,000");
    expect(sayRange({ min: 0, max: 3 }, "h")).toBe("Up to 3 h");
    expect(sayRange({ min: 5, max: null }, "days")).toBe("5 days or more");
  });
  it("reads the prices and times our listings use", () => {
    expect(moneyIn("$1,200–2,000")).toEqual({ min: 1200, max: 2000 });
    expect(moneyIn("$0 (your phone)")).toEqual({ min: 0, max: 0 });
    expect(moneyIn("From $30")).toEqual({ min: 30, max: null });
    expect(moneyIn("Free, or $10 with a drink")).toEqual({ min: 0, max: 10 });
    expect(moneyIn("Several hundred dollars")).toBeNull();
    expect(minutesIn("30–50 min")).toEqual({ min: 30, max: 50 });
    expect(minutesIn("45 min to 2.5 hours")).toEqual({ min: 45, max: 150 });
    expect(minutesIn("30 min to 2+ hours")).toEqual({ min: 30, max: null });
    expect(minutesIn("1 h 15 min")).toEqual({ min: 75, max: 75 });
    expect(minutesIn("5 min + 12–18 h rest + 45 min bake")).toEqual({ min: 770, max: 1130 });
    expect(daysIn("5–7 days")).toEqual({ min: 5, max: 7 });
    for (const t of BIG_TRIPS) { expect(moneyIn(t.budget), t.budget).not.toBeNull(); expect(daysIn(t.days), t.days).not.toBeNull(); }
    for (const p of PROGRAMS) expect(minutesIn(p.minutes), p.minutes).not.toBeNull();
    for (const r of RECIPES) expect(minutesIn(r.timeText), r.timeText).not.toBeNull();
  });
  it("overlaps", () => {
    expect(meets({ min: 900, max: 1500 }, { min: 1000, max: 1200 })).toBe(true);
    expect(meets({ min: 900, max: 1500 }, { min: 1600, max: null })).toBe(false);
  });
});

describe("a budget of your own", () => {
  beforeEach(freshDB);
  it("keeps the old answers meaning what they did", () => {
    expect((["free", "low", "medium", "any"] as const).map(topLevel)).toEqual([0, 1, 2, 3]);
    expect((["free", "low", "medium", "any"] as const).map(bottomLevel)).toEqual([0, 0, 0, 0]);
    expect([topLevel("0-10"), topLevel("20-60"), topLevel("40+")]).toEqual([1, 2, 3]);
    expect([bottomLevel("20-60"), bottomLevel("30-60"), bottomLevel("100+")]).toEqual([1, 2, 3]);
  });
  it("is saved, checked and used for suggestions", async () => {
    const u = await signup({ email: "bud@test.dev", name: "B", password: "test-pass-1" });
    await savePreferences(u.id, { budget: "0-20" });
    expect((await getPreferences(u.id)).budget).toBe("0-20");
    const top = (await getFeed(u.id)).slice(0, 8).filter((r) => r.slot !== "surprise");
    expect(top.every((r) => r.activity.costTier <= 1)).toBe(true);
    await savePreferences(u.id, { budget: "x'; drop" as never });
    expect((await getPreferences(u.id)).budget).toBe("0-20");
    expect(cleanBudget("60-20")).toBe("20-60");
  });
  it("matches events on their own price, and keeps the ones that don't say", () => {
    expect(affords("20-60", "$25 to $40")).toBe(true);
    expect(affords("20-60", "$95")).toBe(false);
    expect(affords("20-60", "")).toBe(true);
    expect(affords("free", "")).toBe(false);
    expect(affords("free", "Free")).toBe(true);
  });
  it("shows on a night out for everyone, without a made-up price", async () => {
    const u = await signup({ email: "bud2@test.dev", name: "B", password: "test-pass-1" });
    const dates = [addDays(cityToday(), 3)];
    expect((await planNight(u.id, { dates, vibe: "dinner", budget: "25-45" }, "london")).note).toBe("Budget: $25 to $45 each");
    expect((await planNight(u.id, { dates, vibe: "dinner", budget: "nope" }, "london")).note).toBe("");
  });
});

describe("dates, distance and workouts", () => {
  it("the Guide takes your own dates, in either order", () => {
    const a = parseAnswers({ when: "dates", from: "2027-01-09", to: "2027-01-05" });
    expect(windowFor(a.when, "2027-01-01", a)).toEqual({ from: "2027-01-05", to: "2027-01-09" });
    expect(windowFor(a.when, "2027-01-07", a)).toEqual({ from: "2027-01-07", to: "2027-01-09" });
    expect(parseAnswers({ when: "dates", from: "soon" }).when).toBe("any");
    expect(parseAnswers({ when: "dates", from: "2027-01-09", to: "" })).toMatchObject({ from: "2027-01-09", to: "2027-01-09" });
  });
  it("the map keeps any distance in its address", () => {
    const p = { ...NO_PICKS, section: "food" as const, within: 3.5 };
    expect(picksFromParams(new URLSearchParams(picksToParams(p))).within).toBe(3.5);
    expect([kmOf("-1"), kmOf("abc"), kmOf(undefined), kmOf(5000)]).toEqual([0, 0, 0, 0]);
  });
  it("programs fit a range of days and a session length", () => {
    const best = matchPrograms({ goal: "muscle", level: "some", days: 3, daysTo: 5, kit: "gym" })[0];
    expect(best.p.days).toBeGreaterThanOrEqual(3);
    expect(best.p.days).toBeLessThanOrEqual(5);
    const short = matchPrograms({ goal: "start", level: "new", session: { min: 0, max: 30 } })[0];
    expect(minutesIn(short.p.minutes)!.min).toBeLessThanOrEqual(30);
  });
});
