import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";
import { createStory, deleteStory, markStoryViewed, storyRings, storyViewers } from "@/lib/stories";
import { addComment, deleteComment, listComments } from "@/lib/comments";
import { myReactions, postTags, react, setPostTags, taggedPosts, untagMe } from "@/lib/interact";
import { friendMatches, notifyNewMatches } from "@/lib/matches";
import { setBoardVisibility } from "@/lib/sharing";
import { setBlock } from "@/lib/blocks";
import { addDays, cityToday, setGoing } from "@/lib/going";
import { listNotifications, remindersFor } from "@/lib/notifications";
import { recapFor, recapNotice, shiftMonth } from "@/lib/recap";

type U = { id: string; username: string };
async function people() {
  const a = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
  const b = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
  const c = await signup({ email: "cy@test.dev", name: "Cy", password: "test-pass-1" });
  return { a, b, c } as Record<"a" | "b" | "c", U>;
}
const befriend = async (x: U, y: U) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
async function uploaded(userId: string, type = "image/jpeg") {
  const t = await createUpload(userId, type, 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}
const aPlace = async () => (await (await db()).query("select id, title from activities where status = 'published' and address is not null and id like 'ldn\\_%' order by id limit 1"))[0];
const kinds = async (id: string) => (await listNotifications(id)).items.map((n) => n.kind);

describe("Out now stories", () => {
  beforeEach(freshDB);

  it("followers see stories, friends-only stays with friends, views and reactions reach the author", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    await setFollow(c.id, a.username, true); // c follows a (not friends)
    const s1 = await createStory(a.id, { path: await uploaded(a.id), caption: "At the market" });
    const s2 = await createStory(a.id, { path: await uploaded(a.id), audience: "friends" });
    expect((await storyRings(c.id)).rings.find((r) => r.user.id === a.id)!.stories.map((s) => s.id)).toEqual([s1.id]);
    expect((await storyRings(b.id)).rings.find((r) => r.user.id === a.id)!.stories.map((s) => s.id)).toEqual([s1.id, s2.id]);
    // Someone who doesn't follow sees nothing.
    const outsider = await signup({ email: "dee@test.dev", name: "Dee", password: "test-pass-1" });
    expect((await storyRings(outsider.id)).rings).toEqual([]);
    // Views and seen state.
    expect((await storyRings(b.id)).rings[0].seen).toBe(false);
    await markStoryViewed(b.id, s1.id);
    await markStoryViewed(b.id, s2.id);
    expect((await storyRings(b.id)).rings.find((r) => r.user.id === a.id)!.seen).toBe(true);
    await react(b.id, { kind: "story", id: s1.id, reaction: "in" });
    expect((await storyViewers(a.id, s1.id)).map((v) => [v.profile.username, v.reaction])).toEqual([[b.username, "in"]]);
    await expect(storyViewers(b.id, s1.id)).rejects.toThrow(/Not found/);
    expect(await kinds(a.id)).toContain("reaction");
    // Can't react to a friends-only story you can't see.
    await expect(react(c.id, { kind: "story", id: s2.id, reaction: "love" })).rejects.toThrow(/isn't available/);
    // Expired stories disappear.
    await (await db()).query("update stories set expires_at = now() - interval '1 minute' where id = $1", [s1.id]);
    expect((await storyRings(c.id)).rings).toEqual([]);
    // Blocking hides stories.
    await setBlock(a.id, b.username, true);
    expect((await storyRings(b.id)).rings).toEqual([]);
    await deleteStory(a.id, s2.id);
    await expect(deleteStory(b.id, s1.id)).rejects.toThrow();
  });
});

describe("matches, reactions, comments and tags", () => {
  beforeEach(freshDB);

  it("matches only between friends whose boards are shared, and both get told once", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    await befriend(a, c);
    const place = await aPlace();
    await saveToBoard(a.id, place.id, "want_to_try");
    await saveToBoard(b.id, place.id, "want_to_try");
    await saveToBoard(c.id, place.id, "want_to_try");
    expect(await friendMatches(a.id)).toEqual([]); // boards private
    await setBoardVisibility(b.id, "friends");
    expect((await friendMatches(a.id))[0].friends.map((f) => f.username)).toEqual([b.username]);
    expect(await friendMatches(b.id)).toEqual([]); // a's board is still private
    await setBoardVisibility(a.id, "friends");
    await notifyNewMatches(a.id, place.id);
    await notifyNewMatches(a.id, place.id);
    expect((await kinds(a.id)).filter((k) => k === "match")).toHaveLength(1);
    expect((await kinds(b.id)).filter((k) => k === "match")).toHaveLength(1);
    expect(await kinds(c.id)).not.toContain("match"); // c's board is private
  });

  it("reactions on nights out and posts, comments, and tags of friends only", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const place = await aPlace();
    const plan = await setGoing(a.id, { activityId: place.id, night: cityToday() });
    await react(b.id, { kind: "going", id: plan.id, reaction: "in" });
    expect(await myReactions(b.id, "going", [plan.id])).toEqual({ [plan.id]: "in" });
    await expect(react(c.id, { kind: "going", id: plan.id, reaction: "in" })).rejects.toThrow(); // friends-only plan
    await expect(react(a.id, { kind: "going", id: plan.id, reaction: "in" })).rejects.toThrow(/yours/);
    await expect(react(b.id, { kind: "going", id: plan.id, reaction: "nope" })).rejects.toThrow();
    await react(b.id, { kind: "going", id: plan.id, reaction: null });
    expect(await myReactions(b.id, "going", [plan.id])).toEqual({});

    await (await db()).query("insert into posts (id, user_id, media_kind, media_url) values ('pa', $1, 'image', 'https://images.unsplash.com/x?w=1')", [a.id]);
    await addComment(b.id, "pa", "Looks fun");
    const list = await listComments("pa", c.id);
    expect(list.comments.map((x) => [x.author.username, x.text, x.canDelete])).toEqual([[b.username, "Looks fun", false]]);
    expect(await kinds(a.id)).toContain("comment");
    await expect(addComment(b.id, "pa", "  ")).rejects.toThrow();
    // The post owner can remove a comment.
    await deleteComment(a.id, list.comments[0].id);
    expect((await listComments("pa", a.id)).comments).toEqual([]);

    await expect(setPostTags(a.id, "pa", [c.username])).rejects.toThrow(/only tag friends/);
    await expect(setPostTags(b.id, "pa", [a.username])).rejects.toThrow(/not found/i);
    await setPostTags(a.id, "pa", [b.username]);
    expect((await postTags("pa", c.id)).map((p) => p.username)).toEqual([b.username]);
    expect((await taggedPosts(b.id, c.id)).map((p) => p.id)).toEqual(["pa"]);
    expect(await kinds(b.id)).toContain("tag");
    await untagMe(b.id, "pa");
    expect(await postTags("pa", a.id)).toEqual([]);
  });
});

describe("the Friday drop and the monthly recap", () => {
  beforeEach(freshDB);

  it("Friday message mentions friends going out; recap counts the month and notifies once", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    await (await db()).query("insert into preferences (user_id, onboarded) values ($1, true) on conflict (user_id) do update set onboarded = true", [b.id]);
    const place = await aPlace();
    const today = cityToday();
    const wd = new Date(today + "T12:00:00Z").getUTCDay();
    const friday = addDays(today, (5 - wd + 7) % 7);
    await setGoing(a.id, { activityId: place.id, night: addDays(friday, 1) }); // Saturday
    await remindersFor(b.id, friday);
    const n = (await listNotifications(b.id)).items.find((x) => x.kind === "weekly_picks")!;
    expect(n.title).toBe("Your weekend");
    expect(n.body).toContain(`${a.username} is going out this weekend: ${place.title}.`);
    expect(n.url).toBe("/going?when=weekend");
    await (await db()).query("insert into reflections (id, user_id, activity_id, enjoyment, created_at) values ('r1', $1, $2, 5, now())", [a.id, place.id]);
    const r = await recapFor(a.id, today.slice(0, 7));
    expect(r.firsts).toBe(1);
    expect(r.newPlaces).toBe(1);
    expect(r.saved).toBe(1); // the going plan put it on the board
    expect(r.highlights.map((h) => h.id)).toEqual([place.id]);
    expect(r.empty).toBe(false);
    const nextMonthFirst = `${shiftMonth(today.slice(0, 7), 1)}-02`;
    expect(await recapNotice(a.id, nextMonthFirst)).toBe(true);
    expect(await recapNotice(a.id, nextMonthFirst)).toBe(false);
    expect(await recapNotice(a.id, `${shiftMonth(today.slice(0, 7), 1)}-10`)).toBe(false);
    expect((await recapFor(b.id, today.slice(0, 7))).empty).toBe(true);
  });
});
