import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { fits, guide, parseAnswers, surprise, windowFor } from "@/lib/guide";
import { allPublished, getActivity, saveToBoard, signup } from "@/lib/services";
import { listEvents } from "@/lib/cityEvents";
import { GUEST_ID } from "@/lib/session";

describe("Lively Guide", () => {
  beforeEach(freshDB);

  it("only returns real, published items, with prices and dates copied from the database", async () => {
    const res = await guide(GUEST_ID, parseAnswers({ interests: ["movement", "creative"], curious: "music", when: "week", budget: "any" }));
    expect(res.picks.length).toBeGreaterThan(0);
    const published = new Map((await allPublished()).map((a) => [a.id, a]));
    for (const p of res.picks) {
      const a = published.get(p.id);
      expect(a, p.id).toBeDefined();
      expect(p.title).toBe(a!.title);
      expect(p.costText).toBe(a!.costText);
    }
    const events = new Map((await listEvents(GUEST_ID, { from: "2000-01-01", limit: 500 })).map((e) => [e.id, e]));
    for (const e of res.events) {
      expect(events.get(e.id)?.priceText).toBe(e.priceText);
      expect(events.get(e.id)?.startsOn).toBe(e.startsOn);
    }
  });

  it("includes one pick from outside the chosen interests and never repeats a category", async () => {
    const res = await guide(GUEST_ID, parseAnswers({ interests: ["food"], when: "any" }));
    const fresh = res.picks.filter((p) => p.fresh);
    expect(fresh.length).toBeLessThanOrEqual(1);
    const cats = await Promise.all(res.picks.map(async (p) => (await getActivity(p.id))!.category));
    expect(new Set(cats).size).toBe(cats.length);
  });

  it("leaves out what's already on the person's board", async () => {
    const u = await signup({ email: "g1@test.dev", name: "G", password: "test-pass-1" });
    const first = await guide(u.id, parseAnswers({ interests: ["creative"], when: "any" }));
    await saveToBoard(u.id, first.picks[0].id);
    const again = await guide(u.id, parseAnswers({ interests: ["creative"], when: "any" }));
    expect(again.picks.map((p) => p.id)).not.toContain(first.picks[0].id);
  });

  it("cleans bad input and shows support for distress language", async () => {
    const a = parseAnswers({ interests: ["nope", "food"], budget: "lots", when: "someday", curious: "x".repeat(1000) });
    expect(a.interests).toEqual(["food"]);
    expect(a.budget).toBe("any");
    expect(a.when).toBe("any");
    expect(a.curious.length).toBe(300);
    const res = await guide(GUEST_ID, parseAnswers({ curious: "honestly I feel hopeless" }));
    expect(res.support).toBe(true);
  });

  it("reads what someone typed as a phrase, not loose words", () => {
    expect(fits("Live musics", "Irish pubs and live trad music").level).toBe(2);
    expect(fits("Live musics", "Vinyl night music").level).toBe(1);
    expect(fits("Live musics", "Jack's Live Bait fishing").level).toBe(0);
    expect(fits("pottery, rock climbing", "Climbing gym").level).toBe(1);
    expect(fits("making something", "Something for everyone").level).toBe(0);
    expect(fits("", "anything").level).toBe(0);
  });

  it("surprises with something different every time, within the practical answers", async () => {
    const answers = parseAnswers({ interests: ["movement"], budget: "free", social: "solo" });
    const all = new Map((await allPublished()).map((a) => [a.id, a]));
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      const p = (await surprise(GUEST_ID, answers, seen))!;
      expect(seen).not.toContain(p.id);
      const a = all.get(p.id)!;
      expect(a.costTier).toBe(0);
      expect(a.social).not.toBe("social");
      seen.push(p.id);
    }
    const cats = new Set(seen.map((id) => all.get(id)!.category));
    expect(cats.size).toBeGreaterThan(1);
  });

  it("the weekend window runs Friday to Sunday", () => {
    expect(windowFor("weekend", "2026-12-16")).toEqual({ from: "2026-12-18", to: "2026-12-20" }); // Wednesday
    expect(windowFor("weekend", "2026-12-19")).toEqual({ from: "2026-12-19", to: "2026-12-20" }); // Saturday
    expect(windowFor("tonight", "2026-12-19")).toEqual({ from: "2026-12-19", to: "2026-12-19" });
  });
});
