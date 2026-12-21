import { describe, expect, it } from "vitest";
import { guideFor } from "@/lib/guides";
import { PATHS } from "@/lib/careers/paths";
import { CAREERS, CREDENTIAL_KINDS, FIELDS, ROUTES, credentialLibrary, matchCareers } from "@/lib/careers/data";

const allLinks = () =>
  CAREERS.flatMap((c) => [
    c.regulated?.url,
    ...c.steps.map((s) => s.link?.url),
    ...c.tryThisWeek.map((s) => s.link?.url),
    ...c.credentials.map((x) => x.link?.url),
    ...(c.schools ?? []).map((s) => s.url),
    ...(c.breakIn ?? []).map((s) => s.link?.url),
  ]).concat(ROUTES.flatMap((r) => r.links.map((l) => l.url))).filter(Boolean) as string[];

describe("career content", () => {
  it("has unique ids and valid fields, routes and credential kinds", () => {
    expect(new Set(CAREERS.map((c) => c.id)).size).toBe(CAREERS.length);
    for (const c of CAREERS) {
      expect(FIELDS.some((f) => f.id === c.field)).toBe(true);
      expect(ROUTES.some((r) => r.id === c.route)).toBe(true);
      expect(c.steps.length).toBeGreaterThanOrEqual(2);
      expect(c.tryThisWeek.length).toBeGreaterThanOrEqual(1);
      expect(c.credentials.length).toBeGreaterThanOrEqual(1);
      for (const cr of c.credentials) expect(CREDENTIAL_KINDS.some((k) => k.id === cr.kind)).toBe(true);
    }
  });

  it("links only to guides that exist", () => {
    for (const c of CAREERS) for (const g of c.guides ?? []) expect(guideFor(g), `${c.id} -> ${g}`).toBeTruthy();
  });

  it("every field has careers", () => {
    for (const f of FIELDS) expect(CAREERS.some((c) => c.field === f.id)).toBe(true);
  });

  it("only links to https pages", () => {
    for (const u of allLinks()) expect(u).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/);
  });

  it("groups credentials into a library with the careers that use them", () => {
    const lib = credentialLibrary();
    const heights = lib.find((c) => c.name === "Working at Heights");
    expect(heights?.careers.map((c) => c.id)).toEqual(expect.arrayContaining(["electrician", "plumber", "carpenter"]));
  });

  it("matches careers to work styles and training time", () => {
    const hands = matchCareers({ styles: ["hands"], route: "apprenticeship" });
    expect(hands.length).toBeGreaterThan(0);
    expect(hands[0].career.route).toBe("apprenticeship");
    expect(hands[0].career.styles).toContain("hands");
    const remote = matchCareers({ styles: ["analytical"], remote: true });
    expect(remote[0].career.remoteFriendly).toBe(true);
    expect(matchCareers({ styles: [] })).toEqual([]);
  });

  it("attaches types, schools and ways in only to careers that exist", () => {
    for (const id of Object.keys(PATHS)) expect(CAREERS.some((c) => c.id === id), id).toBe(true);
    for (const c of CAREERS) {
      const ids = (c.specialties ?? []).map((s) => s.id);
      expect(new Set(ids).size, c.id).toBe(ids.length);
      for (const s of c.specialties ?? []) expect(s.name && s.what && s.path, `${c.id}/${s.id}`).toBeTruthy();
    }
    for (const id of ["physician", "lawyer", "investment-banker", "registered-nurse", "engineer"]) {
      expect(CAREERS.find((c) => c.id === id)?.specialties?.length ?? 0, id).toBeGreaterThanOrEqual(5);
    }
  });
});

import { CAREER_PHOTOS, FIELD_PHOTOS } from "@/lib/careers/photos";
describe("career photos", () => {
  it("only names careers and fields that exist, with Unsplash-style ids", () => {
    for (const [id, ph] of Object.entries(CAREER_PHOTOS)) {
      expect(CAREERS.some((c) => c.id === id), id).toBe(true);
      expect(ph).toMatch(/^\d{10,13}-[0-9a-f]{12}$/);
    }
    for (const id of Object.keys(FIELD_PHOTOS)) expect(FIELDS.some((f) => f.id === id), id).toBe(true);
    expect(Object.keys(CAREER_PHOTOS).length).toBeGreaterThanOrEqual(45);
  });
});

import { deadlinesFor, employersFor, networkFor, searchesFor } from "@/lib/careers/act";
import { roadmap } from "@/lib/careers/roadmap";
describe("acting on a career", () => {
  it("builds https searches, employers, networking and the same roadmap keys in every city", () => {
    for (const c of CAREERS) {
      const keys = (city: "london" | "toronto") => roadmap(c, null, city).flatMap((p) => p.items.map((i) => i.key));
      expect(keys("london")).toEqual(keys("toronto"));
      for (const city of ["london", "toronto"] as const) {
        const links = [...searchesFor(c, city).map((s) => s.url), ...employersFor(c.id, city).map((e) => e.url), ...networkFor(c, city).map((n) => n.url), ...deadlinesFor(c).map((d) => d.link.url)];
        for (const u of links) expect(u, c.id).toMatch(/^https:\/\//);
      }
    }
    expect(employersFor("registered-nurse", "london").map((e) => e.name)).toContain("London Health Sciences Centre");
    expect(employersFor("registered-nurse", "toronto").map((e) => e.name)).toContain("SickKids");
    expect(deadlinesFor(CAREERS.find((c) => c.id === "physician")!)[0].what).toMatch(/OMSAS/);
  });
});

import { OCCUPATIONS, guideNocs } from "@/lib/careers/catalog";
describe("every occupation (NOC)", () => {
  it("lists 500+ unique occupations and links guides only to real careers", () => {
    expect(OCCUPATIONS.length).toBeGreaterThan(500);
    expect(new Set(OCCUPATIONS.map((o) => o.code)).size).toBe(OCCUPATIONS.length);
    for (const o of OCCUPATIONS) { expect(o.code).toMatch(/^\d{5}$/); expect(o.teer).toBeLessThanOrEqual(5); }
    for (const [code, id] of Object.entries(guideNocs())) {
      expect(OCCUPATIONS.some((o) => o.code === code), code).toBe(true);
      expect(CAREERS.some((c) => c.id === id), id).toBe(true);
    }
  });
});
