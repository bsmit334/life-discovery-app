import { NOT_LISTED } from "@/lib/notListed";
import { isMainstreamEatery } from "@/lib/chains";
import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { allPublished, getFeed, signup } from "@/lib/services";
import { mapPlaces } from "@/lib/services";
import { cityOfId, inCity } from "@/lib/cities";
import { festivalActivities, TORONTO_COUNT, TORONTO_EATERIES, TORONTO_GYMS, TORONTO_IDEAS, TORONTO_PLACES, TORONTO_STYLE, TORONTO_VENUES } from "@/lib/toronto";
import { SPOTS } from "@/lib/spots";
import { NEW_LEAGUES } from "@/lib/leagues";
import { TORONTO_TRIPS } from "@/lib/toronto/trips";
import { HOOD_GUIDES } from "@/lib/guides";
import { tripMeta } from "@/lib/trips";
import { createEvent, listEvents } from "@/lib/cityEvents";

describe("cities: London and Toronto", () => {
  beforeEach(freshDB);

  it("knows which city a listing belongs to", () => {
    expect(cityOfId("tor_eat_abc")).toBe("toronto");
    expect(cityOfId("ldn_boler")).toBe("london");
    expect(cityOfId("eat_n123")).toBe("london");
    expect(cityOfId("gd_team-fc-london")).toBe("london");
    expect(cityOfId("act_026")).toBe("london");
    expect(cityOfId("gd_recipe-ramen")).toBe("any");
    expect(cityOfId("act_001")).toBe("any");
    expect(inCity("gd_recipe-ramen", "toronto")).toBe(true);
  });

  it("Toronto data is well formed: unique tor_ ids, coordinates inside the city", () => {
    const ids = [...TORONTO_EATERIES, ...TORONTO_GYMS, ...TORONTO_STYLE, ...TORONTO_VENUES].map((x) => x.id).concat([...TORONTO_PLACES, ...TORONTO_TRIPS].map((p) => `tor_${p.key}`), TORONTO_IDEAS.map((i) => `tor_idea_${i.key}`), festivalActivities().map((f) => f.id), HOOD_GUIDES.map((g) => g.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(TORONTO_COUNT);
    for (const id of ids) expect(id.startsWith("tor_")).toBe(true);
    for (const x of [...TORONTO_EATERIES, ...TORONTO_GYMS, ...TORONTO_STYLE, ...TORONTO_VENUES]) {
      expect(x.lat).toBeGreaterThan(43.57); expect(x.lat).toBeLessThan(43.87);
      expect(x.lng).toBeGreaterThan(-79.65); expect(x.lng).toBeLessThan(-79.1);
    }
    for (const t of TORONTO_TRIPS) expect(tripMeta(`tor_${t.key}`)).toBeTruthy();
  });

  it("each city's listings, feed and map only show that city (plus shared guides)", async () => {
    const u = await signup({ email: "c@test.dev", name: "C", password: "test-pass-1" });
    const tor = await allPublished("toronto");
    const ldn = await allPublished("london");
    // Chain eateries are seeded but kept out of discovery.
    const seeded = TORONTO_COUNT + SPOTS.filter((s) => s.id.startsWith("tor_")).length + NEW_LEAGUES.filter((l) => l.id.startsWith("tor_")).length - TORONTO_EATERIES.filter((e) => isMainstreamEatery(e)).length;
    const shown = tor.filter((a) => a.id.startsWith("tor_")).length;
    // Under 100 came in from two sources and show once (lib/samePlace.ts).
    expect(shown).toBeLessThanOrEqual(seeded);
    expect(shown).toBeGreaterThan(seeded - 100 - NOT_LISTED.size);
    expect(tor.some((a) => cityOfId(a.id) === "london")).toBe(false);
    expect(ldn.some((a) => a.id.startsWith("tor_"))).toBe(false);
    expect(tor.some((a) => a.id.startsWith("gd_recipe-"))).toBe(true);
    expect(tor.filter((a) => a.id.startsWith("tor_idea_")).some((a) => /London|Thames|Fanshawe|Richmond Row/.test(a.summary))).toBe(false);
    expect((await getFeed(u.id, "toronto")).some((r) => cityOfId(r.activity.id) === "london")).toBe(false);
    expect((await getFeed(u.id, "london")).some((r) => r.activity.id.startsWith("tor_"))).toBe(false);
    const torMap = await mapPlaces("toronto");
    expect(torMap.length).toBeGreaterThan(5000);
    expect(torMap.every((a) => a.id.startsWith("tor_") || cityOfId(a.id) === "any")).toBe(true);
  }, 30_000); // loads ~10,000 listings for two cities; slow under a full parallel run

  it("events posted while browsing Toronto stay in Toronto", async () => {
    const u = await signup({ email: "e@test.dev", name: "E", password: "test-pass-1" });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const e = await createEvent(u.id, { title: "Queen West gallery crawl", venue: "Queen St W", startsOn: day }, "toronto");
    expect(e.id.startsWith("tor_")).toBe(true);
    expect((await listEvents(u.id, { city: "toronto" })).map((x) => x.id)).toContain(e.id);
    expect((await listEvents(u.id, { city: "london" })).map((x) => x.id)).not.toContain(e.id);
    const tor = await listEvents(u.id, { city: "toronto", limit: 500 });
    expect(tor.some((x) => x.id === "tor_cev_comicon-2027")).toBe(true);
    expect(tor.every((x) => x.id.startsWith("tor_"))).toBe(true);
    expect((await listEvents(u.id, { city: "london", limit: 500 })).some((x) => x.id.startsWith("tor_"))).toBe(false);
  });
});

describe("Toronto neighbourhood guides", () => {
  it("are Toronto-only guides with nearby real places", async () => {
    await freshDB();
    const { guideFor } = await import("@/lib/guides");
    const { placesFor } = await import("@/lib/related");
    const { allPublished } = await import("@/lib/services");
    const all = await allPublished("toronto");
    expect(HOOD_GUIDES.length).toBeGreaterThan(5);
    for (const g of HOOD_GUIDES) {
      expect(g.id.startsWith("tor_hood-")).toBe(true);
      expect(guideFor(g.id)).toBeTruthy();
      const a = all.find((x) => x.id === g.id)!;
      expect(a).toBeTruthy();
      expect(placesFor(a, all, 8, "Toronto")?.places.length ?? 0).toBeGreaterThan(2);
    }
    expect((await allPublished("london")).some((x) => x.id.startsWith("tor_hood-"))).toBe(false);
  });
});
