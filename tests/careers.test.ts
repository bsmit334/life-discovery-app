import { describe, expect, it } from "vitest";
import { guideFor } from "@/lib/guides";
import { CAREERS, CREDENTIAL_KINDS, FIELDS, ROUTES, credentialLibrary, matchCareers } from "@/lib/careers/data";

const allLinks = () =>
  CAREERS.flatMap((c) => [
    c.regulated?.url,
    ...c.steps.map((s) => s.link?.url),
    ...c.tryThisWeek.map((s) => s.link?.url),
    ...c.credentials.map((x) => x.link?.url),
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
});
