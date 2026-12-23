// Brenden (Dec 2026): a photo on a place has to be of that place, on the map and on its page.
import { leagueById } from "@/lib/leagues";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { db } from "@/lib/db";
import { toPin } from "@/lib/mapPins";
import { checkPicture } from "@/lib/pictureCheck";
import { photoLayers, smallPhoto } from "@/lib/photoSize";
import { thumbOf } from "@/lib/listed";
import { buildShare } from "@/lib/messages";
import { activitiesByIds, allPublished, saveToBoard } from "@/lib/services";
import { previewBoard } from "@/lib/boards";
import { boardForViewer } from "@/lib/sharing";
import { forgetPhotoCache, isGone, isRealPlace, isTakenOver, isTheirSite, pagePhotos, savePhoto, sitePhotoMap, withSitePhoto } from "@/lib/sitephoto";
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
  it("skips gambling pages and domains for sale that kept the business's name", () => {
    expect(isTheirSite("<title>Delilah's</title><p>Situs slot gacor. Bonus maxwin, RTP hari ini.</p>", "Delilah's")).toBe(false);
    expect(isTheirSite("<title>delilahs.com</title><p>Premium domain for sale. Delilahs</p>", "Delilah's")).toBe(false);
    expect(isTheirSite(`<title>Delilah's Gym</title><div slot="a"></div><div slot="b"></div><i slot="c"></i><p>Book class slots. Slots go fast, more slots soon.</p>`, "Delilah's")).toBe(true);
  });
  it("knows a taken-over address from a site that's only being built", () => {
    const spam = "<p>Situs slot gacor. Bonus maxwin, RTP hari ini.</p>";
    expect(isTakenOver("<title>Situs slot gacor</title>")).toBe(true);
    expect(isTakenOver("<title>Gym</title><p>slot1 slot2 slot3 slot4</p>")).toBe(false); // names in a page's code
    expect(isTakenOver("<title>Gym</title><p>slot88 slot777 slot88</p>")).toBe(true);
    expect(isTakenOver("<title>Welcome</title>" + spam)).toBe(true);
    expect(isTakenOver("<title>Delilah's</title><p>This premium domain is for sale</p>")).toBe(true);
    expect(isTakenOver("<title>Bootcamp</title><p>phim sex, xvideos, xnxx</p>")).toBe(true);
    expect(isTakenOver("<title>Clinic</title><p>Sex education for teens. XXX Olympiad.</p>")).toBe(false);
    expect(isTakenOver("<title>Delilah's, coming soon</title>")).toBe(false);
    expect(isTakenOver("<title>Wafels and More</title>" + spam)).toBe(true); // their own site, full of a hacker's casino links
  });
  it("calls an address gone only when it doesn't exist, twice in a row", async () => {
    const fails = (...codes: (string | null)[]) => async () => { const code = codes.shift(); if (code) throw Object.assign(new Error(), { code }); };
    expect(await isGone("x.ca", fails("ENOTFOUND", "ENOTFOUND", "ENOTFOUND", "ENOTFOUND"), 1)).toBe(true);
    expect(await isGone("x.ca", fails("ENOTFOUND", null), 1)).toBe(false); // only "www." works
    expect(await isGone("x.ca", fails("ENOTFOUND", "ENOTFOUND", null), 1)).toBe(false);
    expect(await isGone("x.ca", fails("EAI_AGAIN", "EAI_AGAIN"), 1)).toBe(false);
  });
  it("tells a photo from a logo, a text card and a tiny picture", async () => {
    // Looks like a photo to the check: many shades everywhere.
    const px = Buffer.alloc(800 * 600 * 3);
    for (let y = 0; y < 600; y++) for (let x = 0; x < 800; x++) { const i = (y * 800 + x) * 3; px[i] = (x / 800) * 255; px[i + 1] = (y / 600) * 255; px[i + 2] = 128 + 100 * Math.sin(x / 90) * Math.cos(y / 70); }
    const photo = await sharp(px, { raw: { width: 800, height: 600, channels: 3 } }).jpeg().toBuffer();
    const logo = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#123a2d"/><circle cx="400" cy="300" r="150" fill="#fff"/></svg>')).jpeg().toBuffer();
    const clear = await sharp({ create: { width: 800, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    const evening = await sharp(px.map((v) => v * 0.3), { raw: { width: 800, height: 600, channels: 3 } }).jpeg().toBuffer();
    const place = { photo: true, minWidth: 400 };
    expect(await checkPicture(evening, place)).toBe(true); // Delilah's at dusk
    expect(await checkPicture(photo, place)).toBe(true);
    expect(await checkPicture(logo, place)).toBe(false);
    expect(await checkPicture(logo, { photo: false, minWidth: 400 })).toBe(true); // an event's poster may be flat
    expect(await checkPicture(clear, place)).toBe(false);
    expect(await checkPicture(await sharp(photo).resize(200).toBuffer(), place)).toBe(false);
    expect(await checkPicture(Buffer.from("not a picture"), place)).toBe(false);
  });
});

describe("no stock photo stands in for a real place", () => {
  it("shows a real photo, a map or a name tile on every real place, and only real photos on pins", async () => {
    await freshDB();
    for (const city of ["london", "toronto"] as const) {
      const all = await allPublished(city);
      const places = all.filter(isRealPlace);
      expect(places.length).toBeGreaterThan(500);
      // A league isn't a spot: it shows its sport, and its page says so (lib/leagues.ts).
      const stock = places.filter((a) => !leagueById(a.id) && !a.media.site && a.media.url && !a.media.mapTile).map((a) => a.id);
      expect(stock.filter((id) => !/^ldn_(kensington-market|st-lawrence-market|casa-loma|rom|ago|blue-jays)$/.test(id))).toEqual([]);
      expect(places.filter((a) => a.media.mapTile && !a.media.site && toPin(a).photo)).toEqual([]);
      expect(all.some((a) => a.id.includes("idea_") && a.media.url?.includes("unsplash"))).toBe(true); // ideas keep theirs
    }
  }, 120_000);
  it("shows a found photo with its credit, on the map too", async () => {
    const d = await db();
    await d.query("insert into site_photos (activity_id, image, status, fetched_at) values ($1,'https://delilahslondon.com/outside.jpg','photo',now()) on conflict (activity_id) do update set image = excluded.image, status = 'photo'", [DELILAHS]);
    forgetPhotoCache();
    const a = (await allPublished("london")).find((x) => x.id === DELILAHS)!;
    const now = withSitePhoto(a, await sitePhotoMap());
    expect(now.media.site).toMatchObject({ image: "https://delilahslondon.com/outside.jpg", label: "delilahslondon.com" });
    expect(toPin(now, true)).toMatchObject({ photo: "https://delilahslondon.com/outside.jpg", more: { photoBy: "delilahslondon.com" } });
  });
  it("hides website pictures saved before the logo check until they're checked again", async () => {
    const d = await db();
    const put = (at: string, status: string) => d.query("update site_photos set status = $2, fetched_at = $3 where activity_id = $1", [DELILAHS, status, at]);
    const shown = async () => { forgetPhotoCache(); return (await sitePhotoMap()).has(DELILAHS); };
    await put("2026-12-23T02:00:00Z", "ok"); expect(await shown()).toBe(false);
    await put("2026-12-21T02:00:00Z", "ok"); expect(await shown()).toBe(true); // looked at by eye
    await put("2026-12-23T02:00:00Z", "photo"); expect(await shown()).toBe(true);
  });
  it("keeps a photo when the website doesn't answer, and drops it when the site no longer has one", async () => {
    const d = await db();
    const row = async () => (await d.query("select status, image, fetched_at < now() - interval '20 days' as soon from site_photos where activity_id = $1", [DELILAHS]))[0];
    const check = (image: string | null, answered: boolean) => d.transaction((tx) => savePhoto(tx, DELILAHS, { image, answered }));
    await check("https://delilahslondon.com/outside.jpg", true);
    await check(null, false);
    expect(await row()).toMatchObject({ status: "photo", image: "https://delilahslondon.com/outside.jpg", soon: true });
    await check(null, true);
    expect(await row()).toMatchObject({ status: "nothing", image: null, soon: false });
    await d.transaction((tx) => savePhoto(tx, DELILAHS, { image: null, answered: true, taken: true }));
    expect(await row()).toMatchObject({ status: "taken", image: null });
    await d.transaction((tx) => savePhoto(tx, DELILAHS, { image: null, answered: true, gone: true }));
    expect(await row()).toMatchObject({ status: "gone", image: null });
    await check("https://delilahslondon.com/outside.jpg", true);
  });
  it("doesn't show one advert as the photo of several places", async () => {
    const d = await db();
    const [other] = await d.query("select id from activities where id like 'eat_%' and id <> $1 limit 1", [DELILAHS]);
    await d.transaction((tx) => savePhoto(tx, other.id as string, { image: "https://delilahslondon.com/outside.jpg", answered: true }));
    forgetPhotoCache();
    expect((await sitePhotoMap()).has(DELILAHS)).toBe(false);
    await d.query("delete from site_photos where activity_id = $1", [other.id]);
    forgetPhotoCache();
    expect((await sitePhotoMap()).has(DELILAHS)).toBe(true);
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
