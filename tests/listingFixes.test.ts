import { beforeAll, describe, expect, test } from "vitest";
import { tidy } from "@/lib/listingText";
import { NOT_LISTED } from "@/lib/notListed";
import { allPublished } from "@/lib/services";
import type { Activity } from "@/lib/types";
import { freshDB } from "./helpers";

// Mistakes found in the map data while checking the live site overnight, Dec 23 2026.
let toronto: Activity[], london: Activity[];
beforeAll(async () => { await freshDB(); toronto = await allPublished("toronto"); london = await allPublished("london"); }, 60_000);
const named = (t: string) => toronto.find((a) => a.title === t);

describe("map data mistakes", () => {
  test("businesses filed under the wrong heading aren't offered as things to do", () => {
    expect([...toronto, ...london].filter((a) => NOT_LISTED.has(a.id))).toEqual([]);
    for (const t of ["CJ Drain & Plumbing (Scarborough)", "easyfinancial Services", "President's Choice Financial", "Budweiser Stage"]) expect(named(t), t).toBeUndefined();
    for (const t of ["Superior Mover", "HODL Bitcoin ATM - Dollar Zone"]) expect(named(t), t).toBeUndefined();
    // Real places whose names only sound wrong: a cocktail bar and an art gallery.
    for (const t of ["Ted's Collision & Body Repair", "AC Repair Co."]) expect(named(t), t).toBeTruthy();
    expect(named("RBC Amphitheatre")).toBeTruthy();
  });

  test("clubs and studios filed as gyms and rec centres say what they are", () => {
    expect(named("Spartan Gymnastics")!.costText).toBe("Gymnastics club");
    expect(named("Octopus Garden Yoga Center")!.costText).toBe("Yoga studio");
    expect(named("DZouk Brazilian Dance Centre")!.costText).toBe("Dance studio");
    expect(named("Variety Village")!.summary).not.toMatch(/City's program guide/);
    expect(named("Toronto Trumpet Studio")!.summary).toMatch(/lessons/);
  });

  test("school libraries aren't called public branches", () => {
    for (const t of ["Bora Laskin Law Library", "Robarts Library"]) expect(named(t)!.summary, t).toMatch(/^A university, college or law library/);
    expect(named("Toronto Public Library - College Shaw Branch")!.summary).toMatch(/^A public library branch/);
  });

  test("no doubled commas or spaces in a place's text", () => {
    expect(tidy("750 Wharncliffe Rd S,, London")).toBe("750 Wharncliffe Rd S, London");
    expect(tidy(" , Toronto, ON")).toBe("Toronto, ON");
    const messy = [...toronto, ...london].filter((a) => a.permission === "listing" && /,\s*,|\s,|^\s*,| {2}|Toronto, Toronto/.test([a.title, a.summary, a.address].join("|")));
    expect(messy.map((a) => a.title)).toEqual([]);
  });
});
