import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { CITIES } from "@/lib/cities";
import { exploreStart } from "@/lib/exploreStart";
import { filterPins } from "@/lib/mapFilters";
import { kindsOf } from "@/lib/mapKinds";
import { toPin } from "@/lib/mapPins";
import { readRecent, withRecent } from "@/lib/recentSearches";
import { cityAreas, findSpots, spotById, whereSearch } from "@/lib/searchSpots";
import { mapPlaces } from "@/lib/services";
import { findFromParams, findHref, picksFor, splitWhere } from "@/lib/spotKinds";

beforeAll(freshDB);
const paramsOf = (href: string) => findFromParams(new URLSearchParams(href.split("?")[1]));

describe("splitting what from where", () => {
  it("reads near, close to, nearby and near me", () => {
    expect(splitWhere("coffee near Wortley")).toMatchObject({ what: "coffee", where: "Wortley", strict: false });
    expect(splitWhere("near Western")).toMatchObject({ what: "", where: "Western" });
    expect(splitWhere("yoga close to the university hospital")).toMatchObject({ what: "yoga", where: "university hospital" });
    expect(splitWhere("pizza near me")).toMatchObject({ what: "pizza", where: "me" });
    expect(splitWhere("thrift stores nearby")).toMatchObject({ what: "thrift stores", where: "me" });
    expect(splitWhere("things to do around me")).toMatchObject({ where: "me" });
    expect(splitWhere("pizza")).toBeNull();
    expect(splitWhere("Nearly New Shop")).toBeNull();
  });
  it("turns everyday words into filters", () => {
    expect(picksFor("free things to do")).toMatchObject({ free: true, q: "" });
    expect(picksFor("places to eat")).toMatchObject({ section: "food", q: "" });
    expect(picksFor("free yoga")).toMatchObject({ free: true, q: "yoga" });
  });
  it("keeps filters and the spot in the address", () => {
    const href = findHref({ section: "food", on: ["type.cafe"], q: "latte", within: 2 }, "area:Old North");
    expect(paramsOf(href)).toMatchObject({ near: "area:Old North", picks: { section: "food", on: ["type.cafe"], q: "latte", within: 2 } });
    expect(new URLSearchParams(href.split("?")[1]).get("q")).toBeNull();
  });
});

describe("knowing the place", () => {
  it("finds neighbourhoods, landmarks and places by the names people use", async () => {
    const first = async (q: string, city: "london" | "toronto" = "london") => (await findSpots(q, city))[0]?.title;
    expect(await first("wortley")).toBe("Wortley Village");
    expect(await first("western")).toBe("Western University");
    expect(await first("vic park")).toBe("Victoria Park");
    expect(await first("downtown")).toMatch(/^Downtown/);
    expect(await first("covent garden market")).toBe("Covent Garden Market");
    expect(await first("u of t", "toronto")).toBe("University of Toronto");
    expect(await first("zzqx")).toBeUndefined();
  });
  it("opens every spot it offers, inside the city", async () => {
    for (const city of ["london", "toronto"] as const) {
      const [w, s, e, n] = CITIES[city].bbox;
      for (const q of ["university", "park", "hospital", "station", "downtown"]) for (const hit of await findSpots(q, city)) {
        const spot = await spotById(hit.id, city);
        expect(spot?.title).toBe(hit.title);
      }
      for (const a of await cityAreas(city)) { expect(a.lng).toBeGreaterThan(w - 0.1); expect(a.lng).toBeLessThan(e + 0.1); expect(a.lat).toBeGreaterThan(s - 0.1); expect(a.lat).toBeLessThan(n + 0.1); }
    }
    expect(await spotById("area:Nowhere", "london")).toBeNull();
  });
  it("answers a search with a place in it, and leaves other searches alone", async () => {
    const near = await whereSearch("coffee near wortley", "london");
    expect(near).toMatchObject({ what: "coffee", title: "Wortley Village" });
    expect(paramsOf(near!.href)).toMatchObject({ near: "area:Wortley Village", picks: { q: "coffee" } });
    expect((await whereSearch("pizza in old east village", "london"))?.title).toBe("Old East Village");
    expect((await whereSearch("gym near me", "london"))?.href).toContain("near=me");
    for (const q of ["Shakespeare in the park", "around the world", "made in canada", "near zzqx", "coffee"]) expect(await whereSearch(q, "london"), q).toBeNull();
  });
});

describe("the page before you type", () => {
  it("counts exactly what each button opens", async () => {
    for (const city of ["london", "toronto"] as const) {
      const start = await exploreStart(city, CITIES[city].center);
      const pins = (await mapPlaces(city)).map((a) => toPin(a, false, { kinds: kindsOf(a) }));
      expect(start.kinds.length).toBe(8);
      for (const k of start.kinds) expect(filterPins(pins, paramsOf(k.href).picks, CITIES[city].center).length, k.label).toBe(k.n);
      expect(start.total).toBe(pins.length);
      expect(start.areas.length).toBe(8);
      expect(start.dots.length).toBeLessThan(40_000);
    }
  });
});

describe("recent searches", () => {
  it("keeps the last six, newest first, once each", () => {
    let list = readRecent(null);
    for (const w of ["a", "b", "c", "d", "e", "f", "g", "C"]) list = withRecent(list, { label: w, href: `/discover?q=${w}`, icon: "search" });
    expect(list.map((r) => r.label)).toEqual(["C", "g", "f", "e", "d", "b"]);
  });
  it("only ever links inside Lively", () => {
    expect(readRecent("not json")).toEqual([]);
    expect(readRecent(JSON.stringify([{ label: "x", href: "javascript:alert(1)", icon: "pin" }, { label: "y", href: "//evil.example", icon: "pin" }, { label: "z", href: "/map", icon: "pin" }]))).toHaveLength(1);
  });
});
