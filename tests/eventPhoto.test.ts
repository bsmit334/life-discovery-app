import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { eventPhoto } from "@/lib/eventPhoto";
import { allPublished } from "@/lib/services";
import { listEvents } from "@/lib/cityEvents";
import { CATEGORY_PHOTOS } from "@/lib/photos";

describe("event photos", () => {
  beforeEach(freshDB);

  it("prefers the event's own image, then the linked place, then a venue match, then the category", async () => {
    const places = await allPublished();
    const place = places.find((a) => a.address && !a.isDemo && a.media.url)!;
    const placePhoto = place.media.site?.image ?? place.media.url;
    // A venue match uses only the venue's own website photo, never a stock photo of the place.
    const withSite = { ...place, media: { ...place.media, site: { image: "https://venue.test/og.jpg", label: "venue.test", url: "https://venue.test" } } };
    expect(eventPhoto({ imageUrl: "https://x.test/a.jpg", title: "", venue: "", category: "food" }, places)).toEqual({ src: "https://x.test/a.jpg", generic: false });
    expect(eventPhoto({ activityId: place.id, title: "", venue: "", category: "food" }, places).src).toBe(placePhoto);
    expect(eventPhoto({ title: "Something", venue: place.title, category: "food" }, [withSite]).src).toBe("https://venue.test/og.jpg");
    expect(eventPhoto({ title: "Holiday lights", venue: "Somewhere Unknown Hall", category: "community" }, places).src).toContain("1512474932049");
    expect(eventPhoto({ title: "Something", venue: "Somewhere Unknown Hall", category: "nightlife" }, places)).toEqual({ src: CATEGORY_PHOTOS.nightlife, generic: true });
  });

  it("finds a real photo for some of the seeded events", async () => {
    const places = await allPublished();
    const events = await listEvents("guest", { from: "2000-01-01", limit: 500 });
    const real = events.filter((e) => !eventPhoto(e, places).generic);
    console.log(`events with a specific photo: ${real.length} of ${events.length}`);
    expect(real.length).toBeGreaterThan(0);
  });
});
