import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { cardColumns } from "@/lib/cardColumns";
import { homeMore } from "@/lib/homeMore";
import type { HomeMore } from "@/lib/homeMix";
import type { CardRec } from "@/lib/recommend";
import { recordFeedback, signup } from "@/lib/services";

const ids = (m: HomeMore) => [...m.cards.map((c) => c.activity.id), ...m.events.map((e) => e.id), ...(m.media ? [m.media.key] : []), ...(m.section ? [m.section.example.activity.id] : [])];

describe("Home keeps going", () => {
  let me = "";
  beforeAll(async () => {
    await freshDB();
    me = (await signup({ name: "Ann", email: "ann@example.com", password: "correct-horse-9" })).id;
  });
  it("never repeats anything, always has a photo, and ends only when it runs out", async () => {
    const seen: string[] = [];
    let last: HomeMore | undefined, steps = 0, rows = 0;
    while (!last?.done && steps < 200) {
      last = await homeMore(me, "london", { seen, step: steps++ });
      if (!last.done) expect(last.cards).toHaveLength(8);
      rows += last.events.length ? 1 : 0;
      for (const c of last.cards) expect(c.activity.media.url || c.activity.media.site, c.activity.id).toBeTruthy();
      expect(last.cards.some((c) => c.activity.category === "career")).toBe(false);
      seen.push(...ids(last));
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(steps).toBeGreaterThan(30);
    expect(rows).toBeGreaterThan(3);
    expect(last?.done).toBe(true);
  });
  it("leaves out what you said isn't for you", async () => {
    const [first] = (await homeMore(me, "london", { seen: [], step: 0 })).cards;
    await recordFeedback(me, first.activity.id, "not_for_me");
    expect((await homeMore(me, "london", { seen: [], step: 0 })).cards.map((c) => c.activity.id)).not.toContain(first.activity.id);
  });
  it("copes with a request that makes no sense", async () => {
    expect((await homeMore(me, "london", { seen: "x", step: {} })).cards).toHaveLength(8);
  });
});

describe("photo columns", () => {
  const card = (i: number, site = false) => ({ activity: { id: `c${i}`, title: "Short", media: site ? { url: "x", site: { image: "x" } } : { url: "x" } } }) as unknown as CardRec;
  it("hold every card once, in reading order, and end within one card of each other", () => {
    const cols = cardColumns(Array.from({ length: 30 }, (_, i) => card(i, i % 5 === 0)), 4);
    expect(cols.flat().map((c) => c.at).sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    expect(cols.map((c) => c[0].at)).toEqual([0, 1, 2, 3]);
    expect(Math.max(...cols.map((c) => c.length)) - Math.min(...cols.map((c) => c.length))).toBeLessThanOrEqual(1);
  });
  it("don't move cards already on screen when more load", () => {
    const all = Array.from({ length: 40 }, (_, i) => card(i, i % 3 === 0));
    const before = cardColumns(all.slice(0, 17), 2), after = cardColumns(all, 2);
    before.forEach((c, i) => expect(after[i].slice(0, c.length)).toEqual(c));
  });
});
