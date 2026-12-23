import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { listBoard, signup } from "@/lib/services";
import { getProfile, reelsFeed, setFollow } from "@/lib/social";
import { addDays, cancelGoing, cityToday, eventGoing, goingFor, goingOut, nightOptions, setGoing, updateGoing, visiblePlansOf, weekendNights } from "@/lib/going";
import { setRsvp } from "@/lib/cityEvents";
import { adminUserReports, listBlocked, reportUser, setBlock } from "@/lib/blocks";
import { boardForViewer, followingFeed, setBoardVisibility } from "@/lib/sharing";
import { saveToBoard } from "@/lib/services";

async function people() {
  const a = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
  const b = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
  const c = await signup({ email: "cy@test.dev", name: "Cy", password: "test-pass-1" });
  return { a, b, c } as Record<"a" | "b" | "c", { id: string; username: string }>;
}
const befriend = async (x: { id: string; username: string }, y: { id: string; username: string }) => {
  await setFollow(x.id, y.username, true);
  await setFollow(y.id, x.username, true);
};
const aPlace = async () => (await (await db()).query("select id, title from activities where status = 'published' and address is not null and id like 'ldn\\_%' order by id limit 1"))[0];

describe("nights", () => {
  it("names tonight, tomorrow and the weekend", () => {
    expect(nightOptions("2026-12-21").map((n) => n.label).slice(0, 3)).toEqual(["Tonight", "Tomorrow", "Wednesday"]);
    expect(weekendNights("2026-12-21")).toEqual(["2026-12-25", "2026-12-26", "2026-12-27"]); // Monday -> Fri to Sun
    expect(weekendNights("2026-12-26")).toEqual(["2026-12-26", "2026-12-27"]); // Saturday -> rest of it
    expect(weekendNights("2026-12-27")).toEqual(["2026-12-27"]); // Sunday
  });
});

describe("I'm going", () => {
  beforeEach(freshDB);

  it("counts for everyone, names for friends only, Everyone and Only me work, and it goes on the Life Board", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const place = await aPlace();
    const tonight = cityToday();
    await setGoing(a.id, { activityId: place.id, night: tonight });
    // Friend sees the name; a stranger and a guest see nothing for just one person.
    const forB = await goingFor(place.id, b.id);
    expect(forB.total).toBe(1);
    expect(forB.people.map((p) => p.profile.username)).toEqual([a.username]);
    expect((await goingFor(place.id, c.id)).people).toEqual([]);
    expect((await goingFor(place.id, c.id)).total).toBe(0); // one person is never a number to a stranger
    expect((await goingFor(place.id, "guest")).people).toEqual([]);
    // On the board as a plan for that night.
    const item = (await listBoard(a.id)).find((x) => x.activityId === place.id)!;
    expect(item.state).toBe("planning");
    expect(item.planDate).toBe(tonight);
    // Everyone: a stranger sees the name, a guest still doesn't.
    const mine = (await goingFor(place.id, a.id)).mine[0];
    await updateGoing(a.id, mine.id, { visibility: "public" });
    expect((await goingFor(place.id, c.id)).people.map((p) => p.profile.username)).toEqual([a.username]);
    expect((await goingFor(place.id, "guest")).people).toEqual([]);
    // Only me: no names and not counted.
    await updateGoing(a.id, mine.id, { visibility: "private" });
    expect((await goingFor(place.id, b.id)).total).toBe(0);
    expect((await goingFor(place.id, b.id)).people).toEqual([]);
    expect((await goingFor(place.id, a.id)).mine).toHaveLength(1);
    // Someone else can't change or cancel my plan.
    await expect(updateGoing(b.id, mine.id, { visibility: "public" })).rejects.toThrow(/Not found/);
    await cancelGoing(b.id, mine.id);
    expect((await goingFor(place.id, a.id)).mine).toHaveLength(1);
    await cancelGoing(a.id, mine.id);
    expect((await goingFor(place.id, a.id)).mine).toHaveLength(0);
  });

  it("refuses past nights and far-off ones, and drops nights once they're over", async () => {
    const { a } = await people();
    const place = await aPlace();
    await expect(setGoing(a.id, { activityId: place.id, night: addDays(cityToday(), -1) })).rejects.toThrow(/next two weeks/);
    await expect(setGoing(a.id, { activityId: place.id, night: addDays(cityToday(), 30) })).rejects.toThrow(/next two weeks/);
    await (await db()).query("insert into night_plans (id, user_id, activity_id, night, visibility) values ('old', $1, $2, $3, 'public')", [a.id, place.id, addDays(cityToday(), -3)]);
    await setGoing(a.id, { activityId: place.id, night: cityToday() });
    expect((await (await db()).query("select id from night_plans where id = 'old'")).length).toBe(0);
  });

  it("Tonight view lists busy spots with friends' names, and profiles show plans to friends only", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const place = await aPlace();
    await setGoing(a.id, { activityId: place.id, night: cityToday() });
    await setGoing(c.id, { activityId: place.id, night: cityToday(), visibility: "friends" });
    const out = await goingOut(b.id, [cityToday()], "london");
    const spot = out.spots.find((s) => s.id === place.id)!;
    expect(spot.count).toBe(1); // Cy isn't Bo's friend, and one hidden person isn't mentioned
    expect(spot.people.map((p) => p.username)).toEqual([a.username]);
    expect((await goingOut(a.id, [cityToday()], "london")).mine.map((m) => m.title)).toEqual([place.title]);
    expect((await visiblePlansOf(a.id, b.id)).map((p) => p.title)).toEqual([place.title]);
    expect(await visiblePlansOf(a.id, c.id)).toEqual([]);
  });

  it("event going: names follow the same rules and Only me isn't counted", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const [ev] = await (await db()).query("select id from city_events where status = 'published' and starts_on >= $1 order by starts_on limit 1", [cityToday()]);
    await setRsvp(a.id, ev.id, "going");
    expect((await eventGoing(ev.id, b.id)).people.map((p) => p.username)).toEqual([a.username]);
    expect((await eventGoing(ev.id, c.id)).people).toEqual([]);
    expect((await eventGoing(ev.id, a.id)).myVisibility).toBe("friends");
    await setRsvp(c.id, ev.id, "going");
    await (await import("@/lib/going")).setEventVisibility(c.id, ev.id, "private");
    const { getEvent } = await import("@/lib/cityEvents");
    expect((await getEvent(ev.id, a.id))!.going).toBe(1);
  });
});

describe("blocking and reporting", () => {
  beforeEach(freshDB);

  it("block hides each other everywhere and removes follows", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const place = await aPlace();
    await setGoing(b.id, { activityId: place.id, night: cityToday(), visibility: "public" });
    await setBlock(a.id, b.username, true);
    expect((await listBlocked(a.id)).map((p) => p.username)).toEqual([b.username]);
    expect(await getProfile(a.username, b.id)).toBeNull(); // a blocked b: b can't see a
    expect((await getProfile(b.username, a.id))!.blockedByMe).toBe(true);
    await expect(setFollow(b.id, a.username, true)).rejects.toThrow(/not found/i);
    expect((await goingFor(place.id, a.id)).people).toEqual([]);
    expect((await goingFor(place.id, c.id)).people).toHaveLength(1);
    await (await db()).query("update users set review_status = 'ok' where id = $1", [b.id]); // checked once by a curator
    await (await db()).query("insert into posts (id, user_id, media_kind, media_url) values ('pb', $1, 'image', 'https://images.unsplash.com/x?w=1')", [b.id]);
    expect((await reelsFeed(a.id)).some((p) => p.id === "pb")).toBe(false);
    expect((await reelsFeed(c.id)).some((p) => p.id === "pb")).toBe(true);
    await setBlock(a.id, b.username, false);
    expect(await getProfile(a.username, b.id)).not.toBeNull();
  });

  it("reports reach admins only", async () => {
    const { a, b } = await people();
    await reportUser(a.id, b.username, { kind: "unsafe", reason: "Rude messages" });
    const [admin] = await (await db()).query("select id from users where role = 'admin' limit 1");
    expect((await adminUserReports(admin.id)).map((r) => [r.username, r.kind])).toEqual([[b.username, "unsafe"]]);
    await expect(adminUserReports(a.id)).rejects.toThrow(/Admins only/);
  });
});

describe("sharing the Life Board and the Following feed", () => {
  beforeEach(freshDB);

  it("boards are private until shared, friends-only works, and nothing private leaks", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const place = await aPlace();
    const item = await saveToBoard(a.id, place.id, "want_to_try");
    await (await db()).query("update board_items set notes = 'secret note' where id = $1", [item.id]);
    expect(await boardForViewer(a.id, b.id)).toBeNull();
    expect(await boardForViewer(a.id, a.id)).toHaveLength(1);
    await setBoardVisibility(a.id, "friends");
    const seen = await boardForViewer(a.id, b.id);
    expect(seen!.map((t) => t.title)).toEqual([place.title]);
    expect(JSON.stringify(seen)).not.toContain("secret note");
    expect(await boardForViewer(a.id, c.id)).toBeNull();
    expect(await boardForViewer(a.id, "guest")).toBeNull();
    await setBoardVisibility(a.id, "public");
    expect(await boardForViewer(a.id, c.id)).toHaveLength(1);
    await expect(setBoardVisibility(a.id, "nope")).rejects.toThrow();
  });

  it("feed shows posts, shared nights out and shared board saves from people you follow", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    await setFollow(c.id, a.username, true); // c follows a, not friends
    const place = await aPlace();
    await setGoing(a.id, { activityId: place.id, night: cityToday() });
    const forB = await followingFeed(b.id);
    expect(forB.items.some((i) => i.kind === "going" && i.title === place.title)).toBe(true);
    expect(forB.items.some((i) => i.kind === "board")).toBe(false); // board still private
    const forC = await followingFeed(c.id);
    expect(forC.items.some((i) => i.kind === "going")).toBe(false); // friends-only plan
    await setBoardVisibility(a.id, "public");
    expect((await followingFeed(c.id)).items.some((i) => i.kind === "board" && i.title === place.title)).toBe(true);
    await (await db()).query("insert into posts (id, user_id, media_kind, media_url) values ('pa', $1, 'image', 'https://images.unsplash.com/x?w=1')", [a.id]);
    expect((await followingFeed(c.id)).items.some((i) => i.kind === "post" && i.post.id === "pa")).toBe(true);
  });
});
