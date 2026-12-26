import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { getFeed, getPreferences, listBoard, signup, updateBoardItem } from "@/lib/services";
import { addPhoto, listPhotos } from "@/lib/boardPhotos";
import { getBoardStyle } from "@/lib/boardStyle";
import { forTonight, inSeason, pickStarter, readiness, startBoard, starterFor } from "@/lib/quickstart";
import { CATEGORIES } from "@/lib/types";

const newUser = (n = "new") => signup({ email: `${n}@test.dev`, name: "Nia", password: "test-pass-1" });

describe("quick start", () => {
  beforeEach(freshDB);

  it("suggests a full board covering each interest, with no map tiles or repeated photos", async () => {
    const u = await newUser();
    for (const city of ["london", "toronto"] as const) {
      const s = await starterFor(u.id, { interests: ["food", "movement", "creative"] }, city);
      expect(s.board).toHaveLength(6);
      const cats = new Set<string>(s.board.map((p) => p.activity.category));
      for (const c of ["food", "movement", "creative"]) expect(cats.has(c)).toBe(true);
      expect([...cats].some((c) => !["food", "movement", "creative"].includes(c))).toBe(true); // the surprise
      const photos = s.board.map((p) => p.activity.media.url?.split("?")[0]).filter(Boolean);
      expect(new Set(photos).size).toBe(photos.length);
      expect(s.board.every((p) => !p.activity.media.mapTile)).toBe(true);
      const ids = [...s.board, ...s.spares].map((p) => p.activity.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(s.spares.length).toBeGreaterThan(5);
    }
    // Looking at suggestions saves the interests but nothing on the board, and set-up isn't finished.
    expect(await listBoard(u.id)).toHaveLength(0);
    expect((await getPreferences(u.id)).onboarded).toBe(false);
  });

  it("always leaves something to plan this week, whatever was picked", async () => {
    const u = await newUser();
    const feed = (await getFeed(u.id)).map((r) => r.activity);
    for (const picked of [[], ["career"], ["learning"], ["career", "learning"], ["nightlife"], ["travel"], [...CATEGORIES]] as (typeof CATEGORIES)[number][][])
      for (const month of [0, 6]) {
        const s = pickStarter(feed, picked, "any", month);
        expect(s.board, `${picked}`).toHaveLength(6);
        expect(s.board.filter((p) => !p.activity.media.url && !p.activity.media.site).length, `${picked}`).toBeLessThanOrEqual(2);
        expect(s.board.filter((p) => p.doable).length, `${picked}`).toBeGreaterThanOrEqual(3);
      }
    const free = pickStarter(feed, ["movement", "community"], "free", 6);
    const tier = new Map(feed.map((a) => [a.id, a.costTier]));
    expect(free.board.filter((p) => tier.get(p.activity.id) === 0).length).toBeGreaterThanOrEqual(4);
  });

  it("puts the idea they signed up from first", async () => {
    const u = await newUser();
    const s = await starterFor(u.id, { interests: ["food"], first: "ldn_boler" });
    expect(s.board[0].activity.id).toBe("ldn_boler");
    expect((await starterFor(u.id, { interests: ["food"], first: "nope" })).board).toHaveLength(6);
  });

  it("knows what's in season and what's a longer goal", () => {
    const a = (timeText: string, tags: string[] = []) => ({ timeText, tags });
    expect(inSeason(a("Late Aug–Nov · about 2–3 h"), 11)).toBe(false);
    expect(inSeason(a("Sep–Mar · about 2–3 h"), 0)).toBe(true);
    expect(inSeason(a("Sep–Mar · about 2–3 h"), 5)).toBe(false);
    expect(inSeason(a("2 hours, summer evenings"), 1)).toBe(false);
    expect(inSeason(a("Half day", ["skiing"]), 7)).toBe(false);
    expect(inSeason(a("Evening"), 7)).toBe(true);
    expect(inSeason({ ...a("Half day"), title: "Kayak or canoe Fanshawe Lake" }, 0)).toBe(false);
    expect(inSeason({ ...a("1 hour"), placeKind: "court" }, 11)).toBe(false);
    expect(inSeason({ ...a("1 hour", ["indoor"]), placeKind: "court" }, 11)).toBe(true);
    const r = (id: string, timeText = "Evening") => readiness({ id, timeText, tags: [] }, 5);
    expect(r("gd_cert-csc", "3–6 months")).toBe(0);
    expect(r("gd_trip-lisbon", "6–7 days")).toBe(0);
    expect(r("gd_recipe-pad-thai", "30 min")).toBe(2);
  });

  it("never plans something for a day it can't happen", async () => {
    const trip = (id: string, month: number) => readiness({ id, timeText: "Full day", tags: ["day-trip"], placeKind: "trip" }, month);
    expect(trip("ldn_blue-jays", 11)).toBe(0);
    expect(trip("ldn_blue-jays", 6)).toBe(1);
    expect(trip("ldn_port-stanley", 0)).toBe(0);
    expect(trip("ldn_rom", 11)).toBe(1);
    expect(readiness({ id: "fest_london-comic-con", timeText: "Unknown", tags: ["festival"], placeKind: "venue" }, 11)).toBe(0);
    const t = (title: string, timeText: string, tags: string[] = []) => forTonight({ title, timeText, tags });
    expect(t("Royal Ontario Museum", "Full day", ["day-trip"])).toBe(false);
    expect(t("Meal-prep Sunday", "90 min")).toBe(false);
    expect(t("Focaccia", "Overnight rise")).toBe(false);
    expect(t("Try a boxing class", "1 hour")).toBe(true);
    // Festivals and home games run on their own dates, so they're never the first plan, in any month.
    const u = await newUser();
    const feed = (await getFeed(u.id)).map((r) => r.activity);
    const tags = new Map(feed.map((a) => [a.id, a.tags]));
    for (let month = 0; month < 12; month++) {
      const s = pickStarter(feed, ["travel", "community", "creative"], "any", month);
      for (const p of [...s.board, ...s.spares]) if (p.doable) expect(p.activity.id.startsWith("fest_") || tags.get(p.activity.id)!.includes("game-day"), p.activity.id).toBe(false);
    }
  });

  it("keeps the board in the look and order they saw, once, and a plan sticks", async () => {
    const u = await newUser();
    const s = await starterFor(u.id, { interests: ["food", "movement"] });
    const ids = s.board.map((p) => p.activity.id);
    await startBoard(u.id, { ids, look: "bold" });
    const items = await startBoard(u.id, { ids, look: "bold" }); // a double tap
    expect(items).toHaveLength(6);
    expect((await getPreferences(u.id)).onboarded).toBe(true);
    const { style } = await getBoardStyle(u.id);
    expect([style.theme, style.layout]).toEqual(["lively", "shapes"]);
    expect(style.order.map((id) => items.find((i) => i.id === id)?.activityId)).toEqual(ids);
    expect(items.map((i) => i.title).sort()).toEqual(s.board.map((p) => p.activity.title).sort());
    // Sending it again never undoes a plan.
    await updateBoardItem(u.id, items[0].id, { state: "planning", planDate: "2027-01-09" });
    const again = await startBoard(u.id, { ids, look: "bold" });
    expect(again.find((i) => i.id === items[0].id)).toMatchObject({ state: "planning", planDate: "2027-01-09" });
  });

  it("makes a board out of nothing but your own photos, and finishes set-up", async () => {
    const u = await newUser();
    const jpeg = new Uint8Array(200).fill(1); jpeg.set([0xff, 0xd8, 0xff]);
    const p = await addPhoto(u.id, { full: jpeg, small: jpeg, w: 10, h: 10 });
    expect(await startBoard(u.id, { ids: [], look: "ripped" })).toEqual([]);
    expect((await getPreferences(u.id)).onboarded).toBe(true);
    expect((await getBoardStyle(u.id)).style.layout).toBe("torn");
    expect((await listPhotos(u.id, null)).photos.map((x) => x.id)).toEqual([p.id]);
    // Someone else's photos don't count.
    const other = await newUser("other");
    await expect(startBoard(other.id, { ids: [] })).rejects.toThrow(/at least one/);
  });

  it("refuses an empty or made-up board and ignores unknown looks", async () => {
    const u = await newUser();
    await expect(startBoard(u.id, { ids: [] })).rejects.toThrow(/at least one/);
    await expect(startBoard(u.id, { ids: ["nope"] })).rejects.toThrow(/aren't available/);
    const s = await starterFor(u.id, { interests: ["food"] });
    await startBoard(u.id, { ids: [s.board[0].activity.id], look: "constructor" });
    expect((await getBoardStyle(u.id)).style.layout).toBe("collage");
  });
});
