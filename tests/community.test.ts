import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { allPublished, exportMyData, signup } from "@/lib/services";
import { addCommunityItem, addedBy, adminRatingReports, adminResolveRatingReport, deleteOwnAddition, memberSkills, rateActivity, ratingsFor, ratingSummaries, removeRating, reportRating, topRated } from "@/lib/community";
import { cityOfId } from "@/lib/cities";

const place = { kind: "place" as const, title: "Tiny Test Cafe", summary: "Quiet cafe with good oat lattes and big tables for studying.", address: "123 Dundas St, London", placeKind: "eatery", website: "tinytest.example.com" };

async function admin() {
  const [a] = await (await db()).query("select id from users where role = 'admin' limit 1");
  return a.id as string;
}

describe("member additions", () => {
  beforeEach(freshDB);

  it("adds a place that goes live in the member's city, with their username", async () => {
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const a = await addCommunityItem(alice.id, { ...place, stars: 5, review: "Get the cardamom bun." }, "london");
    expect(a.status).toBe("published");
    expect(a.id.startsWith("mbr_")).toBe(true);
    expect(cityOfId(a.id)).toBe("london");
    expect(a.website).toBe("https://tinytest.example.com/");
    expect(a.placeKind).toBe("eatery");
    expect((await allPublished("london")).some((x) => x.id === a.id)).toBe(true);
    expect((await allPublished("toronto")).some((x) => x.id === a.id)).toBe(false);
    expect((await addedBy(a))?.username).toBeTruthy();
    const r = await ratingsFor(a.id, alice.id);
    expect(r).toMatchObject({ avg: 5, count: 1, mine: { stars: 5, text: "Get the cardamom bun." } });
  });

  it("puts Toronto additions in Toronto only", async () => {
    const bob = await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" });
    const a = await addCommunityItem(bob.id, { ...place, address: "1 Queen St W" }, "toronto");
    expect(a.id.startsWith("tor_mbr_")).toBe(true);
    expect((await allPublished("toronto")).some((x) => x.id === a.id)).toBe(true);
    expect((await allPublished("london")).some((x) => x.id === a.id)).toBe(false);
  });

  it("checks required fields, duplicates and only lets the adder delete", async () => {
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const bob = await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" });
    await expect(addCommunityItem(alice.id, { ...place, address: "" })).rejects.toThrow(/address/);
    await expect(addCommunityItem(alice.id, { ...place, summary: "short" })).rejects.toThrow(/more/);
    const a = await addCommunityItem(alice.id, place);
    await expect(addCommunityItem(bob.id, { ...place, title: "tiny test cafe" })).rejects.toThrow(/already/);
    await expect(deleteOwnAddition(bob.id, a.id)).rejects.toThrow();
    await deleteOwnAddition(alice.id, a.id);
    expect((await allPublished()).some((x) => x.id === a.id)).toBe(false);
  });

  it("adds skills that show in the skills hub list", async () => {
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const s = await addCommunityItem(alice.id, { kind: "skill", title: "Bike repair basics", summary: "Fix a flat, adjust brakes and gears, and save a lot on shop visits.", steps: ["Watch a flat-fix video", "Buy tire levers", "Practise on your own bike"] });
    expect(s.category).toBe("learning");
    expect(s.tags).toContain("skill");
    expect(s.howToBegin).toHaveLength(3);
    expect((await memberSkills("london")).map((x) => x.id)).toContain(s.id);
  });
});

describe("star ratings", () => {
  beforeEach(freshDB);

  it("averages ratings, updates on re-rate, and ranks top rated", async () => {
    const [x, y] = (await allPublished()).filter((a) => a.address).slice(0, 2);
    const users = await Promise.all([1, 2, 3].map((i) => signup({ email: `u${i}@test.dev`, name: `User ${i}`, password: "test-pass-1" })));
    await rateActivity(users[0].id, x.id, { stars: 4, text: "Nice" });
    await rateActivity(users[1].id, x.id, { stars: 5 });
    await rateActivity(users[2].id, x.id, { stars: 5 });
    await rateActivity(users[0].id, x.id, { stars: 3, text: "Changed my mind" });
    await rateActivity(users[0].id, y.id, { stars: 2 });
    const r = await ratingsFor(x.id, users[0].id);
    expect(r.count).toBe(3);
    expect(r.avg).toBe(4.3);
    expect(r.spread).toEqual([0, 0, 1, 0, 2]);
    expect(r.reviews[0].mine).toBe(true);
    expect(r.reviews[0].text).toBe("Changed my mind");
    const top = await topRated("london", 5);
    expect(top[0].activity.id).toBe(x.id);
    expect((await ratingSummaries([x.id, y.id]))[y.id]).toEqual({ avg: 2, count: 1 });
    await expect(rateActivity(users[0].id, x.id, { stars: 6 })).rejects.toThrow(/1 to 5/);
    await removeRating(users[0].id, x.id);
    expect((await ratingsFor(x.id)).count).toBe(2);
  });

  it("lets members report a review and admins hide it", async () => {
    const [x] = (await allPublished()).filter((a) => a.address);
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    const bob = await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" });
    await rateActivity(alice.id, x.id, { stars: 1, text: "rude spam" });
    const author = (await ratingsFor(x.id)).reviews[0].author.username;
    await expect(reportRating(alice.id, x.id, author, "mine")).rejects.toThrow(/own/);
    await reportRating(bob.id, x.id, author, "spam");
    const adminId = await admin();
    const [rep] = await adminRatingReports(adminId);
    expect(rep).toMatchObject({ activityId: x.id, stars: 1, reason: "spam" });
    await expect(adminRatingReports(bob.id)).rejects.toThrow();
    await adminResolveRatingReport(adminId, rep.id, true);
    expect((await ratingsFor(x.id)).count).toBe(0);
    expect(await adminRatingReports(adminId)).toHaveLength(0);
  });

  it("includes ratings and additions in the data export", async () => {
    const [x] = (await allPublished()).filter((a) => a.address);
    const alice = await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" });
    await rateActivity(alice.id, x.id, { stars: 4, text: "Good" });
    await addCommunityItem(alice.id, place);
    const out = await exportMyData(alice.id) as { ratings: unknown[]; added: unknown[] };
    expect(out.ratings).toHaveLength(1);
    expect(out.added).toHaveLength(1);
  });
});
