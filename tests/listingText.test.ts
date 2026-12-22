import { describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/seed";
import { demoExtras, refineIdea } from "@/lib/ideas";
import { localizeActivity, localizeGuide, localLinks, localText } from "@/lib/localize";
import { refineListing } from "@/lib/listingText";
import { ALL_GUIDES } from "@/lib/guides";
import type { Activity } from "@/lib/types";
import { cityOfId } from "@/lib/cities";
import { SUPERSEDED_DEMO } from "@/lib/london";

const act = (over: Partial<Activity>) => ({ id: "x", title: "x", summary: "", category: "movement", tags: [], costText: "", howToBegin: [], media: { kind: "image", emoji: "", gradient: "" }, permission: "listing", isDemo: false, ...over }) as unknown as Activity;

describe("demo ideas", () => {
  it("every demo idea has a real next step in both cities, and no fictional place or placeholder link", () => {
    const { activities } = buildSeed();
    for (const a of activities.filter((x) => x.id.startsWith("act_") && !SUPERSEDED_DEMO.includes(x.id))) {
      for (const city of ["London", "Toronto"] as const) {
        const x = demoExtras(a.id, city);
        expect(x, `${a.id} ${city}`).toBeDefined();
        expect(x!.cta.url).toMatch(/^(https:\/\/|\/)/);
        if (x!.cta.label.startsWith("Search the web")) expect(decodeURIComponent(x!.cta.url)).toContain(city);
      }
      const r = refineIdea(a);
      expect(r.location ?? "").not.toMatch(/\bdemo\b/i);
      expect(r.bookingUrl ?? "").not.toContain("example.com");
      expect(r.summary).not.toMatch(/\bdemo\b/i);
    }
  });
});

describe("shared guides read for the city being browsed", () => {
  it("no London college, health unit or London link in Toronto", () => {
    for (const g of ALL_GUIDES) {
      // Side hustle pages name both cities on purpose.
      if (cityOfId(g.id) !== "any" || g.id.startsWith("gd_hustle-")) continue;
      const t = localizeGuide(g, "toronto");
      const text = JSON.stringify([t.summary, t.steps, t.sections, t.facts, t.links]);
      expect(text, g.id).not.toMatch(/Fanshawe|Middlesex|MLHU|Kiwanis|City of London|London's|in London\b/);
    }
  });
  it("London keeps its own text and links", () => {
    expect(localText("Find a Red Cross course in London", "london")).toBe("Find a Red Cross course in London");
    const links = [{ label: "City of London business licences", url: "https://london.ca/a" }, { label: "City of Toronto: salvage", url: "https://toronto.ca/b" }];
    expect(localLinks("gd_biz-x", links, "london").map((l) => l.label)).toEqual(["City of London business licences"]);
    expect(localLinks("gd_biz-x", links, "toronto").map((l) => l.url)).toEqual([expect.stringContaining("toronto.ca/services-payments"), "https://toronto.ca/b"]);
    // city-owned listings are never changed
    expect(localizeActivity(act({ id: "ldn_x", summary: "in London" }), "toronto").summary).toBe("in London");
  });
});

describe("listing text", () => {
  it("map listings get a description and steps for what they are", () => {
    const park = refineListing(act({ id: "tor_osm_1", summary: "Park in Parkdale, Toronto. Listed from open map data: check their website or call before you go.", costText: "Free" }));
    expect(park.summary).toBe("A park in Parkdale, Toronto. Free to visit: good for a walk, a picnic or a quiet hour outside.");
    expect(park.howToBegin.join(" ")).not.toMatch(/website/);
    const pool = refineListing(act({ id: "gym_1", placeKind: "gym", costText: "Pool", howToBegin: ["a", "b", "Bring a lock, water and a towel"] }));
    expect(pool.howToBegin[0]).toMatch(/lane swim/);
    const eat = refineListing(act({ id: "tor_eat_1", placeKind: "eatery", summary: "Local spot: a Bakery sweets and bakery stop in Leslieville. Patio seating." }));
    expect(eat.summary).toBe("An independent bakery in Leslieville. Patio seating.");
  });
  it("festival summaries read as sentences", () => {
    const f = refineListing(act({ id: "fest_x", summary: "Cultural festival in London, usually late june. Last held Jun 26–28, 2026. 2027 dates not announced." }));
    expect(f.summary).toBe("A cultural festival in London. It usually runs in late June. Last held Jun 26–28, 2026. 2027 dates not announced.");
  });
});
