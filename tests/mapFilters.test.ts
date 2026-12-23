import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CITIES, type CityId } from "@/lib/cities";
import { db, resetConnection } from "@/lib/db";
import { GROUPS, NO_PICKS, SECTIONS, countFilters, countPicks, filterPins, picksFromParams, picksToParams, type Picks } from "@/lib/mapFilters";
import { areasOf, kindsOf } from "@/lib/mapKinds";
import { packPins, toPin, unpackPins, type MapPin } from "@/lib/mapPins";
import { mapPlaces } from "@/lib/services";

const pins = {} as Record<CityId, MapPin[]>;
const pick = (p: Partial<Picks>): Picks => ({ ...NO_PICKS, section: "all", ...p });
const find = (city: CityId, p: Partial<Picks>) => filterPins(pins[city], pick(p), CITIES[city].center);

beforeAll(async () => {
  process.env.DATA_DIR = "memory";
  await resetConnection();
  await db();
  for (const city of ["london", "toronto"] as CityId[]) {
    const all = await mapPlaces(city);
    const areas = areasOf(all);
    pins[city] = unpackPins(JSON.parse(JSON.stringify(packPins(all.map((a) => toPin(a, false, { kinds: kindsOf(a), area: areas.get(a.id) }))))));
  }
}, 120_000);
afterAll(() => resetConnection());

describe("map filters", () => {
  it("narrows food by cuisine, type and area together", () => {
    const thai = find("toronto", { section: "food", on: ["cuisine.thai"] });
    expect(thai.length).toBeGreaterThan(50);
    expect(thai.every((p) => p.category === "food" && p.kinds!.split(" ").includes("thai"))).toBe(true);
    const either = find("toronto", { section: "food", on: ["cuisine.thai", "cuisine.korean"] });
    expect(either.length).toBeGreaterThan(thai.length); // two in one group: either
    const area = thai.find((p) => p.area)!.area!;
    const both = find("toronto", { section: "food", on: ["cuisine.thai", "type.restaurant"], area });
    expect(both.length).toBeLessThan(thai.length); // across groups: all of them
    expect(both.every((p) => p.area === area)).toBe(true);
  });

  it("searches inside a section by name, kind and everyday words", () => {
    expect(find("london", { section: "food", q: "sushi" }).length).toBeGreaterThan(20);
    expect(find("london", { section: "active", q: "sushi" })).toEqual([]);
    expect(find("london", { q: "jiu jitsu" }).length).toBeGreaterThan(3);
    expect(find("london", { section: "active", q: "argyle arena" }).map((p) => p.title)).toContain("Argyle Arena");
    expect(find("toronto", { section: "food", q: "cafés" }).length).toBeGreaterThan(100);
  });

  it("hides chains, keeps free places, and measures distance", () => {
    const from = CITIES.london.center;
    const gyms = find("london", { section: "active", on: ["type.gym"] });
    const local = find("london", { section: "active", on: ["type.gym"], noChains: true });
    expect(local.length).toBeGreaterThan(0);
    expect(local.length).toBeLessThan(gyms.length);
    expect(find("london", { free: true }).some((p) => p.title === "Argyle Arena")).toBe(false);
    const near = find("london", { section: "food", within: 1 });
    expect(near.length).toBeGreaterThan(20);
    expect(near.every((p) => Math.abs(p.lat - from.lat) < 0.01)).toBe(true);
  });

  it("counts match what a tap gives, and never offers a filter with nothing behind it", () => {
    for (const city of ["london", "toronto"] as CityId[]) for (const { id: section } of SECTIONS) {
      const c = countFilters(pins[city], pick({ section }), CITIES[city].center);
      for (const g of c.groups) for (const o of g.options) {
        expect(o.n, `${city} ${section} ${o.id}`).toBeGreaterThan(0);
        expect(find(city, { section, on: [o.id] }).length, `${city} ${section} ${o.id}`).toBe(o.n);
      }
    }
  });

  it("covers nearly every place in a section with a type", () => {
    for (const city of ["london", "toronto"] as CityId[]) for (const { id: section } of SECTIONS) {
      if (section === "all") continue;
      const all = find(city, { section });
      const typed = find(city, { section, on: GROUPS[section][0].options.map((o) => `${GROUPS[section][0].id}.${o.id}`) });
      const ids = new Set(typed.map((p) => p.id));
      const missed = all.filter((p) => !ids.has(p.id)).map((p) => `${p.title} [${p.kinds}]`);
      expect(missed.length / Math.max(all.length, 1), `${city} ${section}: ${missed.slice(0, 40).join("; ")}`).toBeLessThan(0.1);
    }
  });

  it("gives each option its own id, and keeps filters in the address", () => {
    for (const s of SECTIONS) { const ids = GROUPS[s.id].flatMap((g) => g.options.map((o) => `${g.id}.${o.id}`)); expect(new Set(ids).size).toBe(ids.length); }
    const p = pick({ section: "food", q: "noodle bar", on: ["cuisine.thai", "diet.vegan"], area: "Old East Village", noChains: true, within: 5 });
    expect(picksFromParams(new URLSearchParams(picksToParams(p)))).toEqual(p);
    expect(countPicks(p)).toBe(6);
    expect(picksFromParams(new URLSearchParams("km=-3&filter=nope&f=cuisine.thai,x"))).toEqual(pick({}));
  });

  it("keeps the city's pins small", async () => {
    const size = JSON.stringify(packPins(pins.toronto)).length;
    expect(size).toBeLessThan(2_000_000);
  });
});
