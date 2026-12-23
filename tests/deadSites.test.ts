import { describe, expect, it } from "vitest";
import { workingLink } from "../lib/deadSites";
import { EATERIES } from "../lib/eateries";
import { refinePlace } from "../lib/placeInfo";
import type { Activity } from "../lib/types";

const place = (over: Partial<Activity>): Activity => ({ id: "x", title: "A place", summary: "", costText: "Free", tags: [], permission: "listing",
  location: "London, ON", howToBegin: ["Look at their site first"], ...over }) as unknown as Activity;

describe("links to websites that stopped working", () => {
  it("drops taken-over and closed sites, with or without www", () => {
    for (const u of ["https://londonmusicclub.com", "https://www.dundasplace.ca/", "http://curryslondon.com/menu", "https://roll-roll.business.site"])
      expect(workingLink(u)).toBeUndefined();
  });
  it("drops an address that isn't a real one", () => expect(workingLink("http://www.totalten/")).toBeUndefined());
  it("sends moved pages to their new address and leaves the rest alone", () => {
    expect(workingLink("https://www.grandriver.ca/elora-gorge")).toContain("conservation-areas/elora-gorge");
    expect(workingLink("https://www.grandriver.ca/")).toBe("https://www.grandriver.ca/");
    expect(workingLink("/go/abc")).toBe("/go/abc");
    expect(workingLink(undefined)).toBeUndefined();
  });
  it("cleans a listing's links and the step that mentions the site", () => {
    const a = refinePlace(place({ website: "https://dundasplace.ca", bookingUrl: "https://dundasplace.ca", sourceUrl: "https://dundasplace.ca" }));
    expect([a.website, a.bookingUrl, a.sourceUrl]).toEqual([undefined, undefined, undefined]);
    expect(a.howToBegin.join()).not.toMatch(/their site/i);
  });
  it("fixes guides and festivals too, not only places", () =>
    expect(refinePlace(place({ permission: "licensed", tags: ["festival"], bookingUrl: "https://www.londontourism.ca/events/home-county-50" })).website).toBe("https://homecounty.ca/"));
  it("leaves no dead link in the restaurant list", () => {
    for (const e of EATERIES) if (e.website) expect(workingLink(e.website), e.name).toBe(e.website);
  });
});

it("keeps sites that exist but didn't answer, and drops a www. that doesn't", () => {
  for (const u of ["https://plazasushilondon.com", "http://www.flagswipepaintball.com/"]) expect(workingLink(u)).toBe(u);
  expect(workingLink("http://www.themockingbird.ca/")).toBe("https://themockingbird.ca/");
});
