// Descriptions, prices and the app's own words agree with each other.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { createEvent, curatedEvents, getEvent, setRsvp } from "@/lib/cityEvents";
import { db } from "@/lib/db";
import { festivalCost } from "@/lib/festivalCosts";
import { sourceLine } from "@/lib/eventSource";
import { homeCity } from "@/lib/notifications";
import { freeNote, isFree, refineCost } from "@/lib/price";
import { oncePerPlace } from "@/lib/samePlace";
import { kindsOf } from "@/lib/mapKinds";
import { allPublished, exportMyData, mapPlaces, signup } from "@/lib/services";
import type { Activity } from "@/lib/types";
import { freshDB } from "./helpers";

beforeAll(freshDB);

const act = (over: Partial<Activity>) => ({ id: "osm_1", title: "x", summary: "", tags: [], costText: "", costTier: 1, media: { kind: "image" }, ...over }) as unknown as Activity;

describe("events", () => {
  it("an event whose text says it's free has that in its price", () => {
    for (const e of curatedEvents()) {
      if (!/\bfree (admission|entry|event|to attend|to visit|outdoor)|admission is free|\bis free\b|^free /i.test(e.summary)) continue;
      expect(e.priceText, `${e.id} ${e.title}: ${e.summary}`).toMatch(/free/i);
    }
  });

  it("our own events show the current text and price, whatever an older database row says", async () => {
    const d = await db();
    const live = new Set((await d.query("select id from city_events")).map((r) => r.id));
    const e = curatedEvents().find((x) => live.has(x.id) && /free/i.test(x.priceText))!;
    await d.query("update city_events set price_text = 'See the official page', summary = 'old' where id = $1", [e.id]);
    const got = await getEvent(e.id, "");
    expect(got?.priceText).toBe(e.priceText);
    expect(got?.summary).not.toBe("old");
  });
});

describe("where an event came from", () => {
  it("reads as a sentence for every event, with no research labels", () => {
    for (const e of curatedEvents()) {
      const s = sourceLine(e.verification);
      expect(s, e.verification).not.toMatch(/secondary source|\(source|Verified|;|\.\./);
      expect(s, e.verification).toMatch(/^[A-Z].*\.$/);
    }
    expect(sourceLine("Listed by secondary source (source: Songkick)")).toBe("We found this on Songkick, not on the organizer's own page.");
    expect(sourceLine("Verified Dec 20 2026 (some days need a timed ticket) (source: x.com)")).toBe("We checked this on Dec 20, 2026. Source: x.com. Some days need a timed ticket.");
    expect(sourceLine("Hosted by Lively in London")).toBe("Hosted by Lively in London.");
  });
});

describe("listings", () => {
  it("no research notes, buttons that aren't there or broken steps, in either city", async () => {
    for (const city of ["london", "toronto"] as const) {
      for (const a of await allPublished(city)) {
        const text = [a.summary, a.costText, a.timeText, ...a.howToBegin].join(" | ");
        expect(text, a.id).not.toMatch(/not fully confirmed|(spot|try it) \(button above|undefined|\bnull\b/i);
        expect(a.howToBegin.length, a.id).toBeGreaterThan(0);
      }
    }
  });

  it("only calls a festival free when we've read that it is", () => {
    expect(festivalCost("fest_something-new").costText).toBe("Check the price");
    expect(festivalCost("fest_london-ribfest").costTier).toBe(0);
    expect(festivalCost("fest_rock-the-park").costTier).toBe(3);
  });

  it("parks are free, conservation areas aren't, and cheap isn't free", () => {
    const park = refineCost(act({ costText: "Park", costTier: 2 }));
    expect(park.costTier).toBe(0);
    expect(freeNote(park)).toBe("Free to visit");
    expect(refineCost(act({ costText: "Conservation area", costTier: 0 })).costTier).toBe(1);
    expect(isFree(act({ costText: "~$3", costTier: 0 }))).toBe(false);
    expect(isFree(act({ costText: "Free", costTier: 0 }))).toBe(true);
  });

  it("the Free filter leaves out places that are only sometimes free", async () => {
    for (const costText of ["Usually free", "Often free", "Low-cost or free", "By donation", "Animal shelter"]) expect(isFree({ costText, costTier: 0 }), costText).toBe(false);
    for (const c of ["london", "toronto"] as const) for (const a of await mapPlaces(c)) {
      if (kindsOf(a).split(" ").includes("is-free")) expect(a.costText, a.title).not.toMatch(/\b(usually|often|or) free|donation$/i);
    }
  });
  it("shows a place that came from two sources once, and keeps both kinds", () => {
    const a = act({ id: "osm_1", title: "Nickel Brook Brewing Co.", address: "1589 The Queensway", placeKind: "nightlife" as never, tags: ["bar"] });
    const b = act({ id: "eat_1", title: "Nickel Brook Brewing Co", address: "1589 The Queensway, Toronto", placeKind: "eatery" as never, tags: ["food"] });
    const other = act({ id: "osm_2", title: "Nickel Brook Brewing Co.", address: "12 King St", placeKind: "nightlife" as never });
    const out = oncePerPlace([a, b, other]);
    expect(out.map((x) => x.id)).toEqual(["eat_1", "osm_2"]);
    expect(out[0].tags).toEqual(expect.arrayContaining(["bar", "food"]));
  });
});

describe("the app's own words", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx$/.test(f.name) ? [join(dir, f.name)] : []));

  it("never describes Lively as London only, or a board as always private", () => {
    for (const f of [...files("app"), ...files("components")]) {
      const s = readFileSync(f, "utf8");
      expect(s, f).not.toMatch(/\b(in|around) London, Ontario\b(?! and)|London pilot|only ever yours|Life Board and goals are private|Life Board, journey and reflections stay private/);
    }
  });
});

describe("for one person", () => {
  it("weekend picks follow the city they use, and the download has the events they made", async () => {
    const u = (await signup({ email: "lineup@example.com", name: "Lena Up", password: "test-pass-1", birthDate: "1998-02-03", acceptTerms: true } as never)) as { id: string };
    expect(await homeCity(u.id)).toBe("london");
    const [t] = await (await db()).query("select id from city_events where id like 'tor\\_%' limit 1");
    await setRsvp(u.id, t.id, "going");
    expect(await homeCity(u.id)).toBe("toronto");
    const e = await createEvent(u.id, { title: "Porch chess", summary: "Bring a board and play a few games outside.", startsOn: "2027-06-01", venue: "Victoria Park", kind: "other", category: "social" } as never);
    const out = await exportMyData(u.id);
    expect(out.events.map((x) => x.id)).toContain(e.id);
    expect(out.eventAnswers.map((x) => x.eventId)).toContain(t.id);
  });
});
