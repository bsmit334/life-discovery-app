import { cityToday } from "@/lib/dates";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { outHref, outRel, programFor, searchLinks } from "@/lib/affiliate";
import { activePrograms, applyAffiliate, referralStats } from "@/lib/affiliateServer";
import { allFlags, flagOn, setFlag } from "@/lib/flags";
import { createPlacement, featuredSlots, interleave, interestsMatch, recordPlacementEvents, requestPlacement, withFeatured, adminPlacements } from "@/lib/placements";
import { adminSetPlan, entitlements, proStats } from "@/lib/bizPlans";
import { getFeed, savePreferences, signup } from "@/lib/services";
import { GET as go } from "@/app/go/route";

const ENV = ["AFFILIATE_TICKETMASTER", "AFFILIATE_AMAZON", "AFFILIATE_GETYOURGUIDE", "AFFILIATE_VIATOR"];
afterEach(() => ENV.forEach((k) => delete process.env[k]));

async function adminId() {
  return (await (await db()).query("select id from users where role = 'admin' limit 1"))[0].id as string;
}

describe("referral links", () => {
  it("only matches real program domains", () => {
    expect(programFor("https://www.ticketmaster.ca/event/123")?.id).toBe("ticketmaster");
    expect(programFor("https://amazon.ca/dp/B000")?.id).toBe("amazon");
    expect(programFor("https://ticketmaster.ca.evil.example/x")).toBeUndefined();
    expect(programFor("https://notticketmaster.ca/x")).toBeUndefined();
    expect(programFor("javascript:alert(1)")).toBeUndefined();
    expect(programFor("https://www.grandtheatre.com/shows")).toBeUndefined();
  });

  it("routes program links through /go and leaves the rest alone", () => {
    expect(outHref("https://www.grandtheatre.com/x")).toBe("https://www.grandtheatre.com/x");
    const h = outHref("https://www.ticketmaster.ca/event/1", { src: "event", a: "act_1" });
    expect(h.startsWith("/go?")).toBe(true);
    expect(new URLSearchParams(h.slice(4)).get("u")).toBe("https://www.ticketmaster.ca/event/1");
    expect(outRel("https://www.amazon.ca/s?k=x")).toContain("sponsored");
  });

  it("adds IDs as parameters or wraps with a tracking template", () => {
    expect(applyAffiliate("https://www.amazon.ca/s?k=tent")).toMatchObject({ affiliated: false, program: "amazon" });
    process.env.AFFILIATE_AMAZON = "tag=lively0c-20";
    const a = applyAffiliate("https://www.amazon.ca/s?k=tent");
    expect(a.affiliated).toBe(true);
    expect(new URL(a.url).searchParams.get("tag")).toBe("lively0c-20");
    expect(new URL(a.url).searchParams.get("k")).toBe("tent");
    process.env.AFFILIATE_TICKETMASTER = "https://ticketmaster.evyy.net/c/1/2/3?u={url}";
    const t = applyAffiliate("https://www.ticketmaster.ca/event/9");
    expect(t.url).toBe("https://ticketmaster.evyy.net/c/1/2/3?u=" + encodeURIComponent("https://www.ticketmaster.ca/event/9"));
    process.env.AFFILIATE_VIATOR = "{url}-broken";
    expect(applyAffiliate("https://www.viator.com/x").affiliated).toBe(false);
    expect(activePrograms()).toEqual(expect.arrayContaining(["amazon", "ticketmaster", "viator"]));
  });

  it("search links only appear for programs that are switched on", () => {
    expect(searchLinks({ courses: "Electrician", stays: "Bayfield" }, [])).toEqual([]);
    const l = searchLinks({ courses: "Electrician", stays: "Bayfield" }, ["coursera"]);
    expect(l).toHaveLength(1);
    expect(l[0].url).toContain("coursera.org/search?query=Electrician");
  });
});

describe("/go and click tracking", () => {
  beforeEach(freshDB);

  it("forwards program links with the ID, counts the tap without who, and refuses other sites", async () => {
    process.env.AFFILIATE_GETYOURGUIDE = "partner_id=ABC123";
    const res = await go(new Request("http://localhost/go?" + new URLSearchParams({ u: "https://www.getyourguide.com/s/?q=Niagara", s: "trip", a: "act_001" })));
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("location")!).searchParams.get("partner_id")).toBe("ABC123");
    const rows = await (await db()).query("select * from outbound_clicks");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ program: "getyourguide", host: "www.getyourguide.com", src: "trip", activity_id: "act_001", affiliated: true });
    expect(Object.keys(rows[0])).not.toContain("user_id");

    const bad = await go(new Request("http://localhost/go?u=" + encodeURIComponent("https://evil.example/phish")));
    expect(new URL(bad.headers.get("location")!).hostname).toBe("localhost");
    const bot = await go(new Request("http://localhost/go?u=" + encodeURIComponent("https://www.viator.com/x"), { headers: { "user-agent": "Googlebot/2.1" } }));
    expect(bot.status).toBe(302);
    expect(await (await db()).query("select * from outbound_clicks")).toHaveLength(1);

    const stats = await referralStats(await adminId());
    expect(stats.totalClicks).toBe(1);
    expect(stats.programs.find((p) => p.id === "getyourguide")).toMatchObject({ active: true, clicks: 1 });
  });
});

describe("featured placements", () => {
  beforeEach(freshDB);

  it("caps featured cards at about 1 in 10", () => {
    const organic = Array.from({ length: 40 }, (_, i) => `o${i}`);
    const out = interleave(organic, ["f1", "f2", "f3", "f4", "f5", "f6"]);
    const f = out.filter((x) => x.startsWith("f"));
    expect(f.length).toBeLessThanOrEqual(Math.ceil(out.length / 10));
    expect(out.indexOf("f1")).toBe(3);
    expect(out.indexOf("f2")).toBe(13);
    expect(featuredSlots(4)).toBe(0);
    expect(interleave(["a", "b"], ["f"])).toEqual(["a", "b"]);
  });

  it("matches interests from picks or learned weights only", () => {
    expect(interestsMatch({ interests: [] }, { category: "food", tags: [] }, { interests: ["food"], learned: {} })).toBe(true);
    expect(interestsMatch({ interests: ["coffee"] }, null, { interests: [], learned: { "tag:coffee": 0.5 } })).toBe(true);
    expect(interestsMatch({ interests: ["coffee"] }, null, { interests: ["movement"], learned: {} })).toBe(false);
  });

  it("is off by default; when on, shows a labelled card only to matching people", async () => {
    const admin = await adminId();
    const fan = await signup({ email: "fan@test.dev", name: "Fan", password: "test-pass-1" });
    await savePreferences(fan.id, { onboarded: true, interests: ["food"] });
    const other = await signup({ email: "other@test.dev", name: "Other", password: "test-pass-1" });
    await savePreferences(other.id, { onboarded: true, interests: ["movement"] });
    const [food] = await (await db()).query("select id from activities where category = 'food' and status = 'published' order by id limit 1");
    const today = cityToday();
    await createPlacement(admin, { activityId: food.id, surfaces: ["home", "explore"], startsOn: today, endsOn: today, fee: 100 });

    expect((await allFlags()).featured_placements).toBe(false);
    const feed = await getFeed(fan.id);
    expect((await withFeatured(feed, fan.id, "home", "london")).some((r) => r.featured)).toBe(false);

    await setFlag(admin, "featured_placements", true);
    expect(await flagOn("featured_placements")).toBe(true);
    const shown = await withFeatured(feed, fan.id, "home", "london");
    const featured = shown.filter((r) => r.featured);
    expect(featured).toHaveLength(1);
    expect(featured[0].featured?.label).toBe("Sponsored");
    expect(shown.filter((r) => r.activity.id === food.id)).toHaveLength(1);
    expect((await withFeatured(await getFeed(other.id), other.id, "home", "london")).some((r) => r.featured)).toBe(false);
    expect((await withFeatured(feed, "guest", "home", "london")).some((r) => r.featured)).toBe(false);

    await recordPlacementEvents([
      { type: "featured_impression", placementId: featured[0].featured!.placementId, surface: "home" },
      { type: "featured_click", placementId: featured[0].featured!.placementId, surface: "home" },
      { type: "featured_click", placementId: "plc_fake", surface: "home" },
    ]);
    const [p] = (await adminPlacements(admin)).placements;
    expect(p).toMatchObject({ impressions: 1, clicks: 1 });
  });

  it("businesses can't request a spot while it's switched off; only admins flip switches", async () => {
    const u = await signup({ email: "biz@test.dev", name: "Biz", password: "test-pass-1" });
    await expect(requestPlacement(u.id, { activityId: "act_001" })).rejects.toThrow(/coming soon/i);
    await expect(setFlag(u.id, "featured_placements", true)).rejects.toThrow(/Admins only/);
    await expect(createPlacement(u.id, { activityId: "act_001", surfaces: ["home"], startsOn: "2027-01-01", endsOn: "2027-01-31" })).rejects.toThrow(/Admins only/);
  });
});

describe("business Pro plan", () => {
  beforeEach(freshDB);

  it("everyone is Free while Pro is off, even with a plan granted", async () => {
    const admin = await adminId();
    const u = await signup({ email: "pro@test.dev", name: "Pro", password: "test-pass-1" });
    await adminSetPlan(admin, { email: "pro@test.dev", plan: "pro", months: 1 });
    expect(await entitlements(u.id)).toMatchObject({ launched: false, plan: "free", deeperStats: false });
    await expect(proStats(u.id, "act_001")).rejects.toThrow(/coming soon/);
    await setFlag(admin, "business_pro", true);
    expect(await entitlements(u.id)).toMatchObject({ launched: true, plan: "pro", deeperStats: true, boostsPerMonth: 1 });
    await expect(proStats(u.id, "act_001")).rejects.toThrow(/not found/);
  });
});

describe("starter kits", () => {
  it("matches hobbies, classes and hustles, never eateries or look-alikes", async () => {
    const { kitFor } = await import("@/lib/kits");
    const { kitLinks } = await import("@/lib/affiliate");
    expect(kitFor({ title: "LEGO building (sets)", tags: ["collectibles"] })?.id).toBe("lego");
    expect(kitFor({ title: "Pokémon TCG collecting", tags: ["trading-cards"] })?.id).toBe("cards");
    expect(kitFor({ title: "Boxing 101", tags: ["boxing & muay thai"] })?.id).toBe("boxing");
    expect(kitFor({ title: "Sneaker reselling" })?.id).toBe("sneakers");
    expect(kitFor({ title: "Collect and return empties", tags: ["recycling"] })).toBeUndefined();
    expect(kitFor({ title: "Coffee with someone in a job you're curious about", tags: ["networking"] })).toBeUndefined();
    expect(kitFor({ title: "Evergreen Brick Works", tags: ["park"] })).toBeUndefined();
    expect(kitFor({ title: "Paintball Toronto", tags: ["games"] })?.id).not.toBe("paint");
    expect(kitFor({ title: "Sushi Yoga", tags: ["japanese"], placeKind: "eatery" })).toBeUndefined();
    const lego = kitFor({ title: "LEGO MOCs" })!;
    expect(kitLinks(lego.items, [])).toEqual([]);
    const links = kitLinks(lego.items, ["lego"]);
    expect(links.length).toBeGreaterThan(0);
    expect(links.every((l) => l.url.startsWith("https://www.lego.com/en-ca/search?q="))).toBe(true);
  });
});
