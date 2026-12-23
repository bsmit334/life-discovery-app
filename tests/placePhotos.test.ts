// Brenden (Dec 2026): a photo on a place has to be of that place, on the map and on its page.
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { toPin } from "@/lib/mapPins";
import { photoLayers, smallPhoto } from "@/lib/photoSize";
import { thumbOf } from "@/lib/listed";
import { buildShare } from "@/lib/messages";
import { activitiesByIds, allPublished, saveToBoard } from "@/lib/services";
import { previewBoard } from "@/lib/boards";
import { boardForViewer } from "@/lib/sharing";
import { forgetPhotoCache, isRealPlace, isTheirSite, pagePhotos, photoSize, sitePhotoMap, withSitePhoto } from "@/lib/sitephoto";
import { freshDB } from "./helpers";

const DELILAHS = "eat_n10837028818";
// The shape of delilahslondon.com's home page: no sharing picture, drawings as PNGs, one real photo.
const PAGE = `<html><head><title>Delilah&#8217;s</title></head><body>
  <img src="http://delilahslondon.com/wp-content/uploads/2022/03/Asset-1.png">
  <img src="http://delilahslondon.com/wp-content/uploads/2022/03/sign.png">
  <img src="http://delilahslondon.com/wp-content/uploads/2022/03/outside.jpg"></body></html>`;

describe("finding a photo on a place's own page", () => {
  it("takes the real photo and leaves drawings, badges and small pictures", () => {
    expect(pagePhotos(PAGE, "http://delilahslondon.com/")).toEqual(["https://delilahslondon.com/wp-content/uploads/2022/03/outside.jpg"]);
    expect(pagePhotos(`<img src="/logo.jpg"><img src="/team.jpg"><img src="/a-150x150.jpg"><img width="80" src="/b.jpg"><img src="https://tripadvisor.com/x.jpg">`, "https://x.ca")).toEqual([]);
  });
  it("puts what the page says is its picture first, then photos of the building", () => {
    const html = `<script type="application/ld+json">{"@type":"Restaurant","image":["/said.jpg"]}</script><img src="/pasta.jpg"><img src="/x.jpg" alt="Our patio"><div style="background-image:url('/hero.webp')">`;
    expect(pagePhotos(html, "https://x.ca")).toEqual(["https://x.ca/said.jpg", "https://x.ca/x.jpg", "https://x.ca/pasta.jpg", "https://x.ca/hero.webp"]);
  });
  it("picks the largest reasonable copy", () => {
    expect(pagePhotos(`<img src="/s.jpg" srcset="/s.jpg 300w, /m.jpg 1200w, /l.jpg 3000w">`, "https://x.ca")).toEqual(["https://x.ca/m.jpg"]);
  });
  it("skips websites that no longer belong to the business", () => {
    expect(isTheirSite(PAGE, "Delilah's")).toBe(true);
    expect(isTheirSite("<title>Best casino bonus</title> Delilahs", "Delilah's")).toBe(false);
    expect(isTheirSite("<title>Welcome</title> <a href='https://delilahslondon.com'>home</a>", "Delilah's")).toBe(false);
    expect(isTheirSite("<title>Café Zoë</title>", "Cafe Zoe")).toBe(true);
  });
  it("measures JPEGs and WebPs", () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 2, 0x58, 3, 0x20, 3, 0, 0, 0, 0]);
    expect(photoSize(jpg)).toEqual({ width: 800, height: 600 });
    const webp = new Uint8Array(40);
    webp.set(Buffer.from("RIFF0000WEBPVP8X"), 0); webp.set([0x1f, 3, 0, 0x57, 2, 0], 24);
    expect(photoSize(webp)).toEqual({ width: 800, height: 600 });
    expect(photoSize(new Uint8Array(40))).toBeNull();
  });
});

describe("no stock photo stands in for a real place", () => {
  it("shows a real photo, a map or a name tile on every real place, and only real photos on pins", async () => {
    await freshDB();
    for (const city of ["london", "toronto"] as const) {
      const all = await allPublished(city);
      const places = all.filter(isRealPlace);
      expect(places.length).toBeGreaterThan(500);
      const stock = places.filter((a) => !a.media.site && a.media.url && !a.media.mapTile).map((a) => a.id);
      expect(stock.filter((id) => !/^ldn_(kensington-market|st-lawrence-market|casa-loma|rom|ago|blue-jays)$/.test(id))).toEqual([]);
      expect(places.filter((a) => a.media.mapTile && !a.media.site && toPin(a).photo)).toEqual([]);
      expect(all.some((a) => a.id.includes("idea_") && a.media.url?.includes("unsplash"))).toBe(true); // ideas keep theirs
    }
  }, 120_000);
  it("shows a found photo with its credit, on the map too", async () => {
    const d = await db();
    await d.query("insert into site_photos (activity_id, image, status, fetched_at) values ($1,'https://delilahslondon.com/outside.jpg','ok',now()) on conflict (activity_id) do update set image = excluded.image, status = 'ok'", [DELILAHS]);
    forgetPhotoCache();
    const a = (await allPublished("london")).find((x) => x.id === DELILAHS)!;
    const now = withSitePhoto(a, await sitePhotoMap());
    expect(now.media.site).toMatchObject({ image: "https://delilahslondon.com/outside.jpg", label: "delilahslondon.com" });
    expect(toPin(now, true)).toMatchObject({ photo: "https://delilahslondon.com/outside.jpg", more: { photoBy: "delilahslondon.com" } });
  });
  it("puts the verified owner's own photo first, and nobody else's", async () => {
    const d = await db();
    for (const u of ["ow", "vi"]) await d.query("insert into users (id, email, name, username, password_hash) values ($1,$2,$1,$1,'x')", [`u_${u}`, `${u}@example.com`]);
    await d.query("insert into listing_claims (id, activity_id, user_id, business_name, status) values ('c1',$1,'u_ow','D','approved')", [DELILAHS]);
    await d.query("insert into posts (id, user_id, media_kind, media_url, activity_id) values ('p_vi','u_vi','image','https://x.co/selfie.jpg',$1)", [DELILAHS]);
    forgetPhotoCache();
    expect((await sitePhotoMap()).get(DELILAHS)).toContain("outside.jpg");
    await d.query("insert into posts (id, user_id, media_kind, media_url, activity_id) values ('p_ow','u_ow','image','https://x.co/room.jpg',$1)", [DELILAHS]);
    forgetPhotoCache();
    expect((await sitePhotoMap()).get(DELILAHS)).toBe("https://x.co/room.jpg");
  });
});

describe("every page shows the same photo for a listing", () => {
  // Brenden's profile, Dec 23 2026: Golf showed a climber and Ice fishing a pickleball paddle, because that
  // tab used the photo stored with the listing instead of the one its own page shows.
  it("on a profile's Life Board, a shared board and a message", async () => {
    const d = await db();
    const all = await allPublished("london");
    const picks = all.filter((a) => /^(Golf|Ice fishing|Trail running|Backcountry canoe trips|Delilah's)$/.test(a.title));
    expect(picks.length).toBe(5);
    for (const a of picks) await saveToBoard("u_ow", a.id);
    const own = await activitiesByIds(picks.map((a) => a.id));
    const tiles = (await boardForViewer("u_ow", "u_ow"))!;
    expect(tiles).toHaveLength(5);
    for (const t of tiles) expect(t.activity!.media).toEqual(own.get(t.activity!.id)!.media);
    const designed = (await previewBoard("u_ow", null, false)).tiles;
    expect(designed).toHaveLength(5);
    for (const t of designed) expect(t.activity!.media).toEqual(own.get(t.activity!.id)!.media);
    const golf = picks.find((a) => a.title === "Golf")!;
    await sitePhotoMap();
    const card = await d.transaction((tx) => buildShare(tx, "u_ow", { kind: "activity", id: golf.id }));
    expect(card!.image).toBe(thumbOf(golf.media));
  });
});

describe("photo sizes", () => {
  it("asks for a copy that fits a phone", () => {
    const wiki = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/1280px-X.jpg";
    expect([160, 500, 960].map((w) => smallPhoto(wiki, w).match(/(\d+)px-/)![1])).toEqual(["330", "500", "960"]);
    expect(photoLayers(undefined, "")).toBeUndefined();
  });
});
