// The links on events: each goes to that event's own page, and a correction reaches events already saved online.
import { beforeAll, describe, expect, it } from "vitest";
import { curatedEvents, getEvent, listEvents, listedAt, seedCityEvents } from "@/lib/cityEvents";
import { db } from "@/lib/db";
import { eventMapUrl, linkLabel } from "@/lib/eventLinks";
import { eventPhoto } from "@/lib/eventPhoto";
import { freshDB } from "./helpers";

beforeAll(freshDB);

const upcoming = curatedEvents().filter((e) => (e.endsOn ?? e.startsOn) >= "2026-12-23");
const byTitle = (re: RegExp) => upcoming.find((e) => re.test(e.title))!;

/** Venue front pages and calendars: right for nobody looking for one show. */
const FRONT_PAGES = /^https?:\/\/(www\.)?(grandtheatre\.com|yukyuks\.com\/london|londonmusichall\.com(\/upcoming-events)?|canadalifeplace\.com(\/events)?|livenation\.com\/venue\/.*|ticketmaster\.ca\/venue\/.*|londonsymphonia\.ca\/concerts)\/?$/;

describe("event links", () => {
  it("every upcoming event has a secure link, and none stops at a venue's front page", () => {
    for (const e of upcoming) {
      expect(e.url, `${e.id} ${e.title}`).toMatch(/^https:\/\//);
      expect(e.url, `${e.id} ${e.title}`).not.toMatch(FRONT_PAGES);
    }
  });

  it("two different shows at the same venue don't share one show's page", () => {
    const seen = new Map<string, string>();
    for (const e of upcoming.filter((x) => /\/(event|events|show|e)\/[^/]+|\/events\/detail\//.test(x.url!) && !/shows-events-listing/.test(x.url!))) {
      expect(seen.get(e.url!), `${e.title} and ${seen.get(e.url!)}`).toBeUndefined();
      seen.set(e.url!, e.title);
    }
  });

  it("a corrected link, place and last day show even when the saved copy is old", async () => {
    const d = await db();
    const fair = byTitle(/Psychic/), concert = byTitle(/What Makes It Great/);
    await d.query("update city_events set ends_on = null, url = 'https://old.example' where id = $1", [fair.id]);
    await d.query("update city_events set venue = 'Grand Theatre', address = '471 Richmond St' where id = $1", [concert.id]);
    await seedCityEvents(d);
    expect((await listEvents("", { from: "2027-01-24", to: "2027-01-24" })).find((e) => e.id === fair.id)).toMatchObject({ url: fair.url, endsOn: "2027-01-24" });
    expect(await getEvent(concert.id, "")).toMatchObject({ venue: "Wolf Performance Hall", address: "251 Dundas St" });
    expect(listedAt(concert.id, { title: "x", venue: "Grand Theatre" }).venue).toBe("Wolf Performance Hall");
    expect(listedAt("cev_members_own", { title: "Mine", venue: "Here" })).toEqual({ title: "Mine", venue: "Here" });
  });

  it("the button promises tickets only when there are some", () => {
    expect(linkLabel(byTitle(/Window Walk/))).toBe("More info");
    expect(linkLabel(byTitle(/BritRock/))).toBe("More info");
    expect(linkLabel(byTitle(/Gerry Dee/))).toBe("Tickets & info");
  });

  it("directions lead to a real spot", () => {
    const to = (re: RegExp) => decodeURIComponent(eventMapUrl(byTitle(re), "London, ON") ?? "");
    expect(to(/Window Walk/)).toMatch(/236 Dundas St, London, ON$/);
    expect(to(/Lights On Stratford/)).toMatch(/Market Square, Stratford, ON$/);
    expect(eventMapUrl({ venue: "Venue to be announced" }, "Toronto, ON")).toBeUndefined();
  });

  it("the window walk shows shop windows, not another city's lights", () => {
    expect(eventPhoto(byTitle(/Window Walk/), []).src).toContain("1612477431581");
  });
});
