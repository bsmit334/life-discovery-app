import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { EATERIES } from "@/lib/eateries";
import { eateryPhotoId } from "@/lib/eateryPhotos";
import { eventPhoto } from "@/lib/eventPhoto";
import { CAREERS } from "@/lib/careers/data";
import { careerPhoto } from "@/lib/careers/photos";
import { LISTING_PHOTO } from "@/lib/listingPhotos";
import { eventImage, LOST_WEBSITES, NO_WEBSITE_PHOTO, notAPhoto } from "@/lib/photoFilter";
import { CATEGORY_PHOTOS } from "@/lib/photos";
import { allPublished } from "@/lib/services";
import { forgetPhotoCache, pngInfo } from "@/lib/sitephoto";
import type { Activity, Category } from "@/lib/types";

const shown = (title: string, tags: string[] = [], category: Category = "movement", extra = {}) => eventPhoto({ title, venue: "", category, tags, ...extra }, []).src;
const idOf = (src: string) => /photo-([\w-]+)/.exec(src)?.[1];

describe("event photos match the event", () => {
  const raptors = shown("Toronto Raptors vs. 76ers", ["sports"]);
  it("shows basketball for every Raptors game, never climbing or a concert", () => {
    const concert = shown("Some Band", ["music"], "creative");
    for (const team of ["76ers", "Heat", "Jazz", "Magic", "Kings"]) {
      const src = shown(`Toronto Raptors vs. ${team}`, ["sports"]);
      expect(src).toBe(raptors);
      expect(src).not.toBe(concert);
      expect(idOf(src)).not.toBe(idOf(CATEGORY_PHOTOS.movement));
    }
    // Members often add an event with no type.
    expect(shown("Raptors watch night")).toBe(raptors);
  });
  it("tells sports, music, comedy and shows apart", () => {
    const by = {
      hockey: shown("London Knights vs. Erie Otters", ["sports"]), women: shown("Toronto Sceptres vs. Detroit", ["sports"]), sport: shown("Western vs. Guelph", ["sports"]),
      comedy: shown("Gerry Dee: The New Stuff Tour", ["comedy"], "nightlife"), orchestra: shown("London Symphonia: Three Greats", ["music"], "creative"),
      band: shown("Simple Plan", ["music"], "creative"), theatre: shown("Amadeus", ["theatre"], "creative"), dj: shown("Heated Rivalry Dance Party", ["nightlife"], "nightlife"),
      food: shown("Taste Ex", ["food & drink"], "food"), maple: shown("Sugar Shack TO: maple taffy, music and outdoor fun", ["food & drink"], "food"), nye: shown("VIVID NYE '27", ["nightlife"], "nightlife"), raptors,
    };
    expect(new Set(Object.values(by)).size).toBe(Object.keys(by).length);
    for (const src of Object.values(by)) expect(idOf(src)).not.toBe(idOf(CATEGORY_PHOTOS.movement));
  });
  it("gives similar events in one row different photos, and one event the same photo each time", () => {
    const used = new Set<string>();
    const row = ["a", "b", "c", "d"].map((id) => eventPhoto({ id, title: "Toronto Raptors vs. Heat", venue: "", category: "movement", tags: ["sports"] }, [], used).src);
    expect(new Set(row).size).toBe(4);
    expect(shown("Dala", ["music"], "creative", { id: "x1" })).toBe(shown("Dala", ["music"], "creative", { id: "x1" }));
  });
  it("ignores a logo or another show's poster sent as the event's image", () => {
    const poster = "https://aeolianhall.ca/wp-content/uploads/2026/12/Classic-Troubadours_-Clapton-Harrison-600x600.png";
    const logo = "https://images.sidearmdev.com/convert?url=https%3a%2f%2fx.test%2fimages%2flogos%2fsite%2fsite.png&type=jpeg";
    for (const image of [poster, logo]) expect(eventImage(image)).toBeUndefined();
    expect(shown("Hayden", ["music"], "creative", { imageUrl: poster })).toContain("images.unsplash.com");
    expect(eventImage("https://x.test/photos/show.jpg")).toBe("https://x.test/photos/show.jpg");
    expect(eventImage("/api/media/abc")).toBe("/api/media/abc");
  });
});

describe("website photos", () => {
  it("knows a logo or spam from a photo by its address", () => {
    for (const u of ["https://a.ca/logo.png", "https://a.ca/logos/org_1.png", "https://a.ca/x/situs-togel-online.jpg", "https://a.ca/site-placeholder1.png"]) expect(notAPhoto(u), u).toBe(true);
    for (const u of ["https://a.ca/hillcrest-patio.jpg", "https://a.ca/phototour.jpg", "https://a.ca/iconic-burger.jpg", "https://a.ca/slotted-spoon.jpg"]) expect(notAPhoto(u), u).toBe(false);
  });
  it("reads a PNG's size and whether it is see-through", () => {
    const png = new Uint8Array(26); png.set([0x89, 0x50, 0x4e, 0x47]); png[18] = 4; png[22] = 2; png[25] = 6;
    expect(pngInfo(png)).toEqual({ width: 1024, height: 512, clear: true });
    expect(pngInfo(new Uint8Array(30))).toBeNull();
  });
});

describe("listing photos", () => {
  let london: Activity[], toronto: Activity[];
  const hidden = [...NO_WEBSITE_PHOTO].find((id) => id.startsWith("eat_"))!;
  beforeAll(async () => {
    await freshDB();
    const d = await db();
    for (const [id, image] of [[hidden, "https://x.test/a.jpg"], ["idea_board-games", "https://upload.wikimedia.org/sailors.jpg"], ...[...LOST_WEBSITES].map((id) => [id, "https://x.test/b.jpg"])])
      await d.query("insert into site_photos (activity_id, image, status, credit, credit_url, fetched_at) values ($1,$2,'ok',$3,$4,now())", [id, image, id.startsWith("idea_") ? "Someone" : null, id.startsWith("idea_") ? "https://commons.wikimedia.org/x" : null]);
    forgetPhotoCache();
    [london, toronto] = [await allPublished("london"), await allPublished("toronto")];
  });
  const find = (id: string) => [...london, ...toronto].find((a) => a.id === id)!;

  it("has a photo for every festival and every idea without a Wikipedia one", async () => {
    const { IDEA_WIKI } = await import("@/lib/ideas");
    const bare = [...london, ...toronto].filter((a) => /^(tor_)?(idea|fest)_/.test(a.id) && !a.media.url && !IDEA_WIKI[a.id]);
    expect(bare.map((a) => a.title)).toEqual([]);
  });
  it("only names listings that exist", async () => {
    const { TWINS } = await import("@/lib/samePlace"); // left out of lists, but their own page still opens
    const missing = Object.keys(LISTING_PHOTO).filter((id) => !find(id) && !TWINS[id]);
    expect(missing).toEqual([]);
  });
  it("replaces a wrong Wikipedia photo, and never shows a hidden website photo", () => {
    expect(find("idea_board-games").media.site).toBeUndefined();
    expect(find("idea_board-games").media.url).toContain("images.unsplash.com");
    expect(find(hidden).media.site).toBeUndefined();
  });
  it("drops the photo and link of websites that were taken over", () => {
    for (const id of LOST_WEBSITES) {
      const a = find(id);
      expect(a, id).toBeTruthy();
      expect(a.website, id).toBeUndefined();
      expect(a.bookingUrl, id).toBeUndefined();
      expect(a.media.site, id).toBeUndefined();
    }
    expect(EATERIES.filter((e) => LOST_WEBSITES.has(e.id) && e.website)).toEqual([]);
  });
  it("picks food photos by name, then cuisine", () => {
    const p = (name: string, cuisine: string) => eateryPhotoId({ id: "same", name, cuisine });
    expect(p("Captain's Fish & Chips", "Seafood")).toBe(p("Halibut House", "Restaurant"));
    expect(p("Sam Woo BBQ", "Chinese")).toBe(p("Golden Dragon", "Chinese"));
    expect(p("Palgong Tea", "Bubble tea")).toBe(p("CoCo", "Bubble tea"));
    expect(p("Seafood Shack", "Seafood")).not.toBe(p("The Local", "Pub food"));
    expect(p("Kings Delight Caribbean Cuisine", "Restaurant")).toBe(p("Kings", "Caribbean & African"));
    expect(p("The Local", "Pub food")).toBe(p("The Local", "pub food"));
  });
  it("has a photo for every career", () => {
    expect(CAREERS.filter((c) => !careerPhoto(c.id)).map((c) => c.id)).toEqual([]);
  });
});
