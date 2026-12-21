import { describe, expect, it } from "vitest";
import { gymActivities, GYMS } from "../lib/gyms";
import { isMapListing, refinePlace, typeFromName, webSearchUrl } from "../lib/placeInfo";
import { withSitePhoto } from "../lib/sitephoto";

const gym = (name: string) => gymActivities(GYMS.filter((g) => g.name === name))[0];

describe("map-data places", () => {
  it("describes Extreme Indoor Golf as indoor golf, with its real website and address", () => {
    const a = refinePlace(gym("Extreme Indoor Golf"));
    expect(a.costText).toBe("Indoor golf");
    expect(a.summary).toMatch(/golf simulators/);
    expect(a.summary).not.toMatch(/recreation/);
    expect(a.website).toBe("https://extremeindoorgolf.com");
    expect(a.address).toMatch(/^1790 Dundas/);
    expect(a.tags).toContain("golf");
    expect(a.tags).not.toContain("rec centre");
  });

  it("types places by name only when the map type is vague", () => {
    expect(typeFromName("Forest City Velodrome")?.type).toBe("Velodrome");
    expect(typeFromName("West London Crossfit")?.type).toBe("CrossFit gym");
    expect(typeFromName("Forest Glen Driving Range")?.type).toBe("Driving range");
    const pool = refinePlace({ ...gym("Extreme Indoor Golf"), costText: "Pool", summary: "A public pool in London." });
    expect(pool.costText).toBe("Pool");
  });

  it("links to a web search when there is no website", () => {
    const u = webSearchUrl({ title: "Golddiggers", address: "Dundas Street" }, "London");
    expect(u).toContain("google.com/search?q=");
    expect(decodeURIComponent(u)).toContain("Golddiggers Dundas Street London Ontario");
  });

  it("shows a map of the spot instead of an unrelated stock photo", () => {
    const a = refinePlace(gym("Elite Personal Fitness"));
    expect(isMapListing(a)).toBe(true);
    const shown = withSitePhoto(a, new Map());
    expect(shown.media.mapTile).toBe(true);
    expect(shown.media.url).toContain("tile.openstreetmap.org");
  });
});
