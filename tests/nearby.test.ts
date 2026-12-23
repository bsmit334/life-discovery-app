import { NOT_LISTED } from "@/lib/notListed";
import { TWINS } from "@/lib/samePlace";
import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { allPublished } from "@/lib/services";
import { mapPlaces } from "@/lib/services";
import { GUEST_ID } from "@/lib/session";
import { placesFor } from "@/lib/related";
import { hasKinds, matchPlaces } from "@/lib/nearby";
import { IDEA_KINDS } from "@/lib/nearbyKinds";
import { ideaExtras } from "@/lib/ideas";
import { IDEAS } from "@/lib/master";
import { TORONTO_IDEAS } from "@/lib/toronto";
import { SPOTS } from "@/lib/spots";
import { CITIES, cityOfId, type CityId } from "@/lib/cities";
import { km } from "@/lib/geo";
import type { Activity } from "@/lib/types";

const all = {} as Record<CityId, Activity[]>;
beforeAll(async () => {
  await freshDB();
  for (const city of ["london", "toronto"] as const) all[city] = await allPublished(city);
}, 120_000);

const find = (city: CityId, key: string) => {
  const a = all[city].find((x) => x.id === `${city === "toronto" ? "tor_" : ""}idea_${key}`);
  if (!a) throw new Error(`No idea ${key} in ${city}`);
  return placesFor(a, all[city], 8, CITIES[city].name);
};

describe("places for an idea, on our own map", () => {
  it("every idea has a decision about which places suit it", () => {
    for (const i of IDEAS) expect(hasKinds(`idea_${i.key}`), i.key).toBe(true);
    for (const i of TORONTO_IDEAS) expect(hasKinds(`tor_idea_${i.key}`), i.key).toBe(true);
  });

  it("no idea sends people to an outside map", () => {
    for (const key of Object.keys(IDEA_KINDS)) for (const p of ["", "tor_"]) {
      expect(ideaExtras(`${p}idea_${key}`)?.cta.url ?? "", key).not.toMatch(/google\.[a-z.]+\/maps|maps\.google/);
    }
  });

  it.each([
    ["chess", /chess|board|library/i], ["pottery-wheel-throwing", /pottery|clay/i], ["knitting", /yarn|wool|fabric|shed/i],
    ["curling", /curling/i], ["guitar", /guitar|music/i], ["bowling", /bowl/i],
  ])("%s gets fitting places in both cities", (key, fits) => {
    for (const city of ["london", "toronto"] as const) {
      const p = find(city, key);
      expect(p?.places.length, city).toBeGreaterThan(0);
      expect(`${p!.places[0].title} ${p!.places[0].sub}`).toMatch(fits);
    }
  });

  it("a place the idea names comes first, and is listed once", () => {
    expect(find("london", "karaoke")!.places[0].title).toMatch(/Winks/);
    expect(find("london", "comic-books")!.places.filter((p) => /^Heroes/.test(p.title)).length).toBe(1);
  });

  it("only suggests places in the city being browsed, or a real day trip", () => {
    for (const city of ["london", "toronto"] as const) for (const a of all[city].filter((x) => hasKinds(x.id))) {
      const m = matchPlaces(a.id, all[city], CITIES[city].center)!;
      for (const x of [...m.do, ...m.gear, ...m.ask]) {
        expect([city, "any"], `${a.id} ${x.id}`).toContain(cityOfId(x.id));
        expect(km(CITIES[city].center, { lat: x.lat!, lng: x.lng! }), `${a.id} ${x.id}`).toBeLessThan(400);
      }
    }
  });

  it("everything suggested can be shown on our map", async () => {
    const pins = new Set((await mapPlaces("london")).map((p) => p.id));
    for (const key of ["chess", "knitting", "guitar", "curling", "pottery-wheel-throwing", "vinyl-records"]) {
      for (const p of find("london", key)!.places) expect(pins.has(p.id), `${key} ${p.id}`).toBe(true);
    }
  });

  it("the extra places are seeded once each, with a location", () => {
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    for (const s of SPOTS) {
      const city = cityOfId(s.id) as CityId;
      // One that another source also listed shows under that one instead (lib/samePlace.ts).
      if (TWINS[s.id]) continue; // shown once, under its other listing
      // Closed, or not a thing to do after all: hidden on purpose, so it must not show.
      if (NOT_LISTED.has(s.id)) { expect(all[city].some((x) => x.id === s.id), s.id).toBe(false); continue; }
      const same = all[city].filter((a) => a.id === s.id || (a.title.toLowerCase().replace(/[^a-z0-9]/g, "") === s.name.toLowerCase().replace(/[^a-z0-9]/g, "")));
      expect(all[city].filter((a) => a.id === s.id).length, s.id).toBeLessThanOrEqual(1);
      expect(same.length, `${s.id} ${s.name}`).toBeGreaterThan(0);
      expect(km(CITIES[city].center, s), s.id).toBeLessThan(80);
    }
  });
});
