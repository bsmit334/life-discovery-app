import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWikiPhotos, WIKI_TITLES } from "@/lib/wikiphotos";
import { osmTile } from "@/lib/sitephoto";

const wiki = {
  query: {
    normalized: [{ from: "Eldon House", to: "Eldon House" }],
    pages: {
      "1": { title: "Eldon House", pageimage: "Eldon_House_London.jpg" },
      "2": { title: "Springbank Park", pageimage: "Nonfree_local.jpg" },
      "3": { title: "Museum London" },
    },
  },
};
const commons = {
  query: {
    normalized: [{ from: "File:Eldon_House_London.jpg", to: "File:Eldon House London.jpg" }, { from: "File:Nonfree_local.jpg", to: "File:Nonfree local.jpg" }],
    pages: {
      "-1": { title: "File:Nonfree local.jpg", missing: "" },
      "9": {
        title: "File:Eldon House London.jpg",
        imageinfo: [{ thumburl: "https://upload.wikimedia.org/x/1280px-Eldon.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Eldon_House_London.jpg", extmetadata: { Artist: { value: '<a href="/u">Jane Doe</a>' }, LicenseShortName: { value: "CC BY-SA 4.0" } } }],
      },
    },
  },
};

describe("Wikimedia place photos", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses only free Commons files, with the author and licence", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => (String(url).includes("commons") ? commons : wiki) })));
    const res = await fetchWikiPhotos(["ldn_eldon-house", "ldn_springbank", "ldn_museum-london", "not_mapped"]);
    expect(res).toHaveLength(3);
    const eldon = res.find((r) => r.activityId === "ldn_eldon-house")!;
    expect(eldon.image).toBe("https://upload.wikimedia.org/x/1280px-Eldon.jpg");
    expect(eldon.credit).toBe("Jane Doe · CC BY-SA 4.0 · Wikimedia Commons");
    expect(eldon.creditUrl).toContain("commons.wikimedia.org/wiki/File:");
    expect(res.find((r) => r.activityId === "ldn_springbank")!.image).toBeNull(); // not on Commons
    expect(res.find((r) => r.activityId === "ldn_museum-london")!.image).toBeNull(); // no photo
  });

  it("skips logos", async () => {
    const logo = { query: { pages: { "1": { title: "Eldon House", pageimage: "Eldon_logo.png" } } } };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => (String(url).includes("commons") ? commons : logo) })));
    const [r] = await fetchWikiPhotos(["ldn_eldon-house"]);
    expect(r.image).toBeNull();
  });

  it("maps real London places to articles", () => {
    expect(WIKI_TITLES.ldn_tvp).toBe("Thames Valley Parkway");
  });

  it("builds the map tile for a point", () => {
    expect(osmTile(0, 0, 1)).toBe("https://tile.openstreetmap.org/1/1/1.png");
  });
});
