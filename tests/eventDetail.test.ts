import { describe, expect, it } from "vitest";
import { curatedEvents, shortDescription } from "@/lib/cityEvents";
import { factualDescription, icsFor, longDateLabel } from "@/components/events/format";
import descriptions from "@/lib/data/event-descriptions.json";

describe("event page content", () => {
  it("every upcoming curated event has a written description", () => {
    const upcoming = curatedEvents().filter((e) => (e.endsOn ?? e.startsOn) >= "2026-12-21");
    expect(upcoming.length).toBeGreaterThan(100);
    expect(upcoming.filter((e) => !e.summary)).toEqual([]);
    expect(Object.keys(descriptions).every((id) => curatedEvents().some((e) => e.id === id))).toBe(true);
  });

  it("trims a source's description at a sentence without adding words", () => {
    const long = "First sentence here. " + "More words ".repeat(60);
    const out = shortDescription(long, 200);
    expect(out.length).toBeLessThanOrEqual(201);
    expect(long.startsWith(out.replace(/…$/, ""))).toBe(true);
    expect(shortDescription("  Short   one. ")).toBe("Short one.");
  });

  it("builds a factual fallback description and a calendar file", () => {
    const e = { id: "cev_x", title: "Test Show", venue: "Aeolian Hall", startsOn: "2027-01-23", timeText: "8:00 p.m.", url: "https://example.com" };
    expect(longDateLabel("2027-01-23")).toContain("January 23");
    expect(factualDescription(e, "London, ON")).toContain("Test Show at Aeolian Hall in London, ON is on");
    const ics = icsFor(e, "London, ON");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270123");
    expect(ics).toContain("DTEND;VALUE=DATE:20270124");
    expect(ics).toContain("LOCATION:Aeolian Hall\\, London\\, ON");
  });
});
