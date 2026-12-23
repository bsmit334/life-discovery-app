import { TWINS } from "@/lib/samePlace";
import { isMainstreamEatery } from "@/lib/chains";
import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { allPublished, getActivity, getFeed, signup } from "@/lib/services";
import { relatedPosts } from "@/lib/social";
import { EATERIES } from "@/lib/eateries";
import { GYMS } from "@/lib/gyms";
import { ALL_GUIDES, guideFor } from "@/lib/guides";
import { DAY_TRIPS, tripMeta } from "@/lib/trips";
import { placesFor } from "@/lib/related";

describe("food, travel, gym and guides", () => {
  beforeEach(freshDB);

  it("seeds every eatery, gym, day trip and guide once", async () => {
    await signup({ email: "a@test.dev", name: "A", password: "test-pass-1" });
    const all = await allPublished();
    // Chains are seeded but kept out of discovery; independents are all there.
    expect(all.filter((a) => a.placeKind === "eatery")).toHaveLength(EATERIES.filter((e) => !isMainstreamEatery(e) && !TWINS[e.id]).length);
    expect(all.some((a) => /harvey|tim hortons|mcdonald/i.test(a.title))).toBe(false);
    expect(all.filter((a) => a.placeKind === "gym")).toHaveLength(GYMS.length);
    expect(all.filter((a) => a.id.startsWith("gd_"))).toHaveLength(ALL_GUIDES.length);
    for (const t of DAY_TRIPS) expect(tripMeta(`ldn_${t.key}`)).toBeTruthy();
    expect(EATERIES.length).toBeGreaterThan(800);
    expect(new Set(ALL_GUIDES.map((g) => g.id)).size).toBe(ALL_GUIDES.length);
  });

  it("keeps restaurants from flooding the main feed", async () => {
    const u = await signup({ email: "b@test.dev", name: "B", password: "test-pass-1" });
    const feed = await getFeed(u.id);
    expect(feed.filter((r) => r.activity.placeKind === "eatery").length).toBeLessThanOrEqual(10);
    expect(feed.some((r) => r.activity.id.startsWith("gd_"))).toBe(true);
  });

  it("finds real places and related posts for an idea", async () => {
    const u = await signup({ email: "c@test.dev", name: "C", password: "test-pass-1" });
    const all = await allPublished();
    const recipe = (await getActivity("gd_recipe-bibimbap", u.id))!;
    expect(guideFor(recipe.id)?.sections.length).toBeGreaterThan(1);
    const korean = placesFor(recipe, all);
    expect(korean?.places.length ?? 0).toBeGreaterThan(0);
    const knights = (await getActivity("ldn_london-knights", u.id))!;
    expect(placesFor(knights, all)?.heading).toBe("Nearby");
    const posts = await relatedPosts(recipe, u.id);
    expect(Array.isArray(posts)).toBe(true);
  });
});
