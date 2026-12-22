import { describe, expect, it } from "vitest";
import { cityToday, daysUntil } from "@/lib/dates";
import { prettyHours } from "@/lib/hours";
import { photosFirst } from "@/lib/recommend";
import { searchActivities } from "@/lib/search";
import type { Activity } from "@/lib/types";

describe("day countdowns use the city's date, not the server's", () => {
  // 9:30 pm on Dec 21 in London, Ontario is already Dec 22 on a UTC server.
  const evening = new Date("2026-12-22T02:30:00Z");
  it("knows it is still the 21st", () => expect(cityToday(evening)).toBe("2026-12-21"));
  it("counts whole days", () => {
    expect(daysUntil("2026-12-21", evening)).toBe(0);
    expect(daysUntil("2026-12-22", evening)).toBe(1);
    expect(daysUntil("2026-12-23", evening)).toBe(2);
    expect(daysUntil("2026-12-20", evening)).toBe(-1);
  });
  it("is right across the clock change", () => expect(daysUntil("2027-03-15", new Date("2027-03-13T17:00:00Z"))).toBe(2));
});

describe("opening hours read like a person wrote them", () => {
  it("uses am and pm, and handles past midnight", () => {
    expect(prettyHours("Hours: Sun-Thu 10:30-28:00 · Fri-Sat 11:00-00:00")).toBe("Hours: Sun-Thu 10:30am to 4am · Fri-Sat 11am to midnight");
    expect(prettyHours("Mon-Sun 12:00-23:30")).toBe("Daily noon to 11:30pm");
    expect(prettyHours("Mon-Sun 00:00-24:00")).toBe("Daily open 24 hours");
  });
});

const act = (id: string, title: string, over: Partial<Activity> = {}) =>
  ({ id, title, summary: "", tags: [], category: "food", costText: "", timeText: "", location: "", quality: 0.5, media: { kind: "image", url: `https://x/${id}` }, ...over }) as unknown as Activity;

describe("search", () => {
  const all = [act("a", "Quiet night in", { summary: "Order a pizza" }), act("b", "Homemade pizza"), act("c", "Café Bleu"), act("d", "Salsa class")];
  it("puts name matches first", () => expect(searchActivities(all, "pizza").map((a) => a.id)).toEqual(["b", "a"]));
  it("ignores accents, case and plurals", () => expect(searchActivities(all, "CAFES").map((a) => a.id)).toEqual(["c"]));
  it("needs every word", () => expect(searchActivities(all, "pizza salsa")).toEqual([]));
  it("finds nothing for an empty search", () => expect(searchActivities(all, "  ")).toEqual([]));
});

describe("photos come first in a grid", () => {
  it("keeps every card and spaces out the ones without a photo", () => {
    const recs = Array.from({ length: 12 }, (_, i) => ({ activity: act(String(i), "x", i % 2 ? {} : { media: { kind: "placeholder" } as Activity["media"] }) }));
    const out = photosFirst(recs, 3);
    expect(out).toHaveLength(12);
    expect(out.slice(0, 5).map((r) => r.activity.media.kind)).toEqual(["image", "image", "image", "placeholder", "image"]);
  });
});
