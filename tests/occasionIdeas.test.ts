import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { allPublished, signup } from "@/lib/services";
import { getPlan } from "@/lib/friends";
import { addDays } from "@/lib/going";
import { stopKindsOf } from "@/lib/nightOut";
import { occasionIdeas, planOccasion } from "@/lib/occasionIdeas";
import { occasionById, type Details } from "@/lib/occasions";
import hours from "@/lib/data/holiday-hours.json";
import type { Activity } from "@/lib/types";

let me: string;
let places: Map<string, Activity>;
beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T17:00:00Z") });
  await freshDB();
  me = (await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" })).id;
  places = new Map((await allPublished("london")).map((a) => [a.id, a]));
}, 120_000);
afterAll(() => { vi.useRealTimers(); });
const get = (id: string, d: Partial<Details> = {}, city: "london" | "toronto" = "london") => occasionIdeas(me, occasionById(id)!, { likes: [], ...d }, city);
const all = (x: Awaited<ReturnType<typeof get>>) => x.sections.flatMap((s) => s.ideas);

describe("ideas for an occasion", () => {
  it("opens New Year's Eve with its own events, and says who's open", async () => {
    const x = await get("new-years-eve");
    expect(x.date).toBe("2026-12-31");
    expect(x.events.length).toBeGreaterThan(5);
    expect(x.events[0].title).toMatch(/new year|nye/i);
    expect(x.events.every((e) => e.day! <= "2026-12-31" && (e.endsOn ?? e.day!) >= "2026-12-31")).toBe(true);
    expect(x.hours?.source).toBe("Tourism London");
    expect(all(x).some((i) => i.why?.startsWith("Open "))).toBe(true);
    expect(new Set(all(x).map((i) => i.id)).size).toBe(all(x).length);
  });
  it("puts what they like first, and says why", async () => {
    const x = await get("birthday", { likes: ["sushi"] });
    const food = x.sections.find((s) => s.id === "food")!;
    expect(x.sections[0].ideas[0].why).toBe("Because you said sushi");
    expect(food.ideas.filter((i) => i.why === "Because you said sushi").length).toBeGreaterThan(3);
  });
  it("finds things no usual stop covers", async () => {
    const x = await get("birthday", { likes: ["pottery"] });
    expect(x.sections.some((s) => s.title === "For pottery") || x.events.some((e) => e.why)).toBe(true);
  });
  it("keeps kids out of bars and away from 19+ parties", async () => {
    const x = await get("new-years-eve", { kids: true });
    for (const i of all(x)) expect(places.get(i.id)!.tags).not.toContain("bar & pub");
    expect(x.events.map((e) => e.id)).toContain("cev_nye27-victoria-park");
    expect(x.events.map((e) => e.id)).not.toContain("cev_nye27-toboggan");
  });
  it("has the Super Bowl's time and channels, and never another day's events", async () => {
    const x = await get("super-bowl");
    expect(x.game).toMatchObject({ time: "6:30 pm", on: "CTV, TSN, DAZN" });
    expect(x.events.every((e) => /super ?bowl/i.test(e.title))).toBe(true);
    expect((await get("super-bowl", {}, "toronto")).events.length).toBeGreaterThan(0);
    expect((await get("valentines-day")).events.some((e) => /super ?bowl/i.test(e.title))).toBe(false);
  });
  it("only shows offers somebody really posted", async () => {
    expect((await get("super-bowl")).offers).toEqual([]);
    const a = [...places.values()].find((p) => p.placeKind === "eatery")!;
    const d = await db();
    await d.query("insert into business_deals (id, activity_id, user_id, title, detail, ends_on) values ('deal1',$1,$2,'Half-price wings','During the game','2027-02-14'),('deal2',$1,$2,'Old one','','2027-01-01')", [a.id, me]);
    expect((await get("super-bowl")).offers.map((o) => [o.title, o.where, o.href])).toEqual([["Half-price wings", a.title, `/activity/${a.id}`]]);
  });
  it("says when it can't find the area", async () => {
    expect((await get("restaurant", { near: "zzxqy" })).near).toBeNull();
    expect((await get("restaurant", { near: "wortley" })).near).toMatch(/wortley/i);
  });
  it("lists hours only for places we have", () => {
    for (const id of Object.keys(hours[0].hours)) expect(places.has(id), id).toBe(true);
  });
});

describe("making the plan", () => {
  const find = (k: string) => [...places.values()].find((a) => stopKindsOf(a)[0] === k)!.id;
  it("groups the picks into stops around the event, without what they typed about anyone", async () => {
    const { id } = await planOccasion(me, { occasion: "new-years-eve", budget: "0-50", picks: [
      { kind: "place", id: find("food"), stop: "food" }, { kind: "event", id: "cev_4c704911ec", stop: "activity" }, { kind: "place", id: find("drinks"), stop: "drinks" }] });
    const p = (await getPlan(id, me))!;
    expect([p.title, p.planDate, p.note]).toEqual(["New Year's Eve", "2026-12-31", "Budget: up to $50 each"]);
    expect(p.night.stops.map((s) => s.kind)).toEqual(["food", "activity", "drinks"]);
    expect(p.night.stops.every((s) => s.timeText)).toBe(true);
  });
  it("can start with no places, for when you're hosting", async () => {
    const { id } = await planOccasion(me, { occasion: "thanksgiving", title: "Our place", time: "5 pm" });
    expect(await getPlan(id, me)).toMatchObject({ title: "Our place", planDate: "2027-10-11", timeText: "5 pm" });
  });
  it("refuses what can't work, in words", async () => {
    await expect(planOccasion(me, { occasion: "nope" })).rejects.toThrow("what you're planning");
    await expect(planOccasion(me, { occasion: "birthday" })).rejects.toThrow("Pick a day first");
    await expect(planOccasion(me, { occasion: "birthday", date: "2026-12-01" })).rejects.toThrow("next year");
    await expect(planOccasion(me, { occasion: "birthday", date: addDays("2026-12-23", 3), picks: [{ kind: "event", id: "cev_4c704911ec", stop: "activity" }] })).rejects.toThrow("isn't on that day");
    await expect(planOccasion(me, { occasion: "birthday", date: "2027-01-05", picks: [{ kind: "place", id: "gone", stop: "food" }] })).rejects.toThrow("isn't listed any more");
  });
});
