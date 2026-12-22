import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { createUpload, objectExists, writeLocal } from "@/lib/storage";
import { highlightsFor, saveHighlight } from "@/lib/highlights";
import { react } from "@/lib/interact";
import { getThread, inbox, sendMessage, shareToPeople } from "@/lib/messages";
import { listNotifications } from "@/lib/notifications";
import { answerStory, createStory, getStorySettings, saveStorySettings, searchForStory, setStoryPerson, storyArchive, storyInsights, storyRingOf, storyRings, storySource } from "@/lib/stories";
import { replyToStory } from "@/lib/storyReplies";
import { cleanLink, cleanLook, cleanStickers } from "@/lib/storyStickers";
import { filterMatrix } from "@/lib/storyPhoto";

type U = { id: string; username: string };
const join = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" }) as Promise<U>;
const befriend = async (x: U, y: U) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
async function file(userId: string, type = "image/jpeg") {
  const t = await createUpload(userId, type, 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}
const expire = async (id: string, days = 0) => (await db()).query("update stories set expires_at = now() - interval '1 minute' - $2 * interval '1 day' where id = $1", [id, days]);
const sees = async (v: U, id: string) => (await storyRings(v.id)).rings.some((r) => r.stories.some((s) => s.id === id));

describe("sticker rules", () => {
  it("keeps what we understand, in range", () => {
    const out = cleanStickers([
      { kind: "text", text: " Hi ", x: 900, y: -4, scale: 99, color: "url(x)", font: "nope" }, { kind: "script" }, null, { kind: "poll", question: "Go?", options: ["Yes"] },
      { kind: "poll", options: ["a", "b", "c", "d", "e"] }, { kind: "link", url: "javascript:alert(1)" }, { kind: "link", url: "example.ca/menu" },
    ]);
    expect(out.map((s) => s.kind)).toEqual(["text", "poll", "link"]);
    expect(out[0]).toMatchObject({ text: "Hi", x: 100, y: 0, scale: 5, color: "#ffffff", font: "modern" });
    expect(out[1]).toMatchObject({ options: ["a", "b", "c", "d"] });
    expect(new Set(out.map((s) => s.id)).size).toBe(3);
    expect(cleanLink("https://bank.com@evil.com")).toBeNull();
    expect(cleanLook({ filter: "evil", start: 5, end: 900 })).toEqual({ start: 5, end: 65 });
  });
  it("paints filters the way CSS shows them", () => {
    const px = (css: string, [r, g, b]: number[]) => { const m = filterMatrix(css); return [0, 1, 2].map((k) => Math.round(m[k * 4] * r + m[k * 4 + 1] * g + m[k * 4 + 2] * b + m[k * 4 + 3])); };
    expect(px("grayscale(1)", [255, 0, 0])).toEqual([54, 54, 54]);
    expect(px("brightness(1.1) contrast(1)", [100, 100, 100])).toEqual([110, 110, 110]);
    expect(px("hue-rotate(-12deg)", [90, 90, 90])).toEqual([90, 90, 90]);
  });
});

describe("stories", () => {
  beforeEach(freshDB);

  it("close friends, hiding, muting and blocking decide who sees a story", async () => {
    const [a, b, c] = [await join("ann"), await join("bo"), await join("cy")];
    await befriend(a, b); await befriend(a, c);
    await setStoryPerson(a.id, { username: b.username, list: "close" });
    const s = await createStory(a.id, { path: await file(a.id), audience: "close" });
    expect([await sees(b, s.id), await sees(c, s.id)]).toEqual([true, false]);
    await expect(react(c.id, { kind: "story", id: s.id, reaction: "love" })).rejects.toThrow();
    await expect(replyToStory(c.id, s.id, { text: "hi" })).rejects.toThrow(/isn't available/);
    // Kept in a highlight, it stays for close friends.
    await saveHighlight(a.id, null, { title: "Mine", items: [`story:${s.id}`] });
    expect([(await highlightsFor(a.id, b.id)).length, (await highlightsFor(a.id, c.id)).length]).toEqual([1, 0]);
    const open = await createStory(a.id, { path: await file(a.id) });
    await setStoryPerson(a.id, { username: c.username, list: "hidden" });
    expect(await sees(c, open.id)).toBe(false);
    expect(await storyRingOf(c.id, a.username)).toBeNull();
    // Muting only tidies your own row.
    await setStoryPerson(b.id, { username: a.username, list: "muted" });
    expect(await sees(b, open.id)).toBe(false);
    expect((await storyRingOf(b.id, a.username))!.stories).toHaveLength(2);
    expect((await getStorySettings(a.id)).hidden.map((p) => p.username)).toEqual([c.username]);
    await setBlock(b.id, a.username, true);
    expect(await storyRingOf(b.id, a.username)).toBeNull();
  });

  it("a like, a vote and an answer reach only the person who posted", async () => {
    const [a, b, c] = [await join("ann"), await join("bo"), await join("cy")];
    await befriend(a, b); await befriend(a, c);
    const s = await createStory(a.id, { path: await file(a.id), stickers: [{ id: "p1", kind: "poll", question: "Skate?", options: ["Yes", "No"] }, { id: "q1", kind: "question", prompt: "Best cafe?" }] });
    expect((await storyRingOf(b.id, a.username))!.stories[0].answers).toEqual({});
    await react(b.id, { kind: "story", id: s.id, reaction: "love" });
    expect((await answerStory(b.id, s.id, { stickerId: "p1", choice: 1 })).answer).toEqual({ choice: 1, votes: [0, 1] });
    await answerStory(b.id, s.id, { stickerId: "p1", choice: 0 }); // changed their mind
    await answerStory(b.id, s.id, { stickerId: "q1", text: "The one on Dundas" });
    await expect(answerStory(b.id, s.id, { stickerId: "p1", choice: 7 })).rejects.toThrow();
    await expect(answerStory(a.id, s.id, { stickerId: "p1", choice: 0 })).rejects.toThrow(/own story/);
    // Someone else never sees the votes before voting, or the answers at all.
    expect((await storyRingOf(c.id, a.username))!.stories[0].answers).toEqual({});
    await expect(storyInsights(c.id, s.id)).rejects.toThrow(/Not found/);
    const mine = await storyInsights(a.id, s.id);
    expect(mine.answers.map((x) => [x.stickerId, x.choice ?? x.text]).sort()).toEqual([["p1", 0], ["q1", "The one on Dundas"]]);
    const titles = (await listNotifications(a.id)).items.map((n) => [n.title, n.url]);
    expect(titles).toContainEqual([`${b.username} liked your story`, `/stories/${a.username}?s=${s.id}`]);
    expect(titles.map((t) => t[0])).toContain(`${b.username} answered your question`);
  });

  it("replies land in messages, follow the reply setting, and lose the picture after a day", async () => {
    const [a, b, c] = [await join("ann"), await join("bo"), await join("cy")];
    await befriend(a, b); await setFollow(c.id, a.username, true);
    const s = await createStory(a.id, { path: await file(a.id) });
    await replyToStory(b.id, s.id, { text: "Where is this?" });
    const m = (await getThread(a.id, b.username)).messages[0];
    expect(m).toMatchObject({ body: "Where is this?", share: { kind: "story", id: s.id, image: s.mediaUrl } });
    await saveStorySettings(a.id, { replies: "friends" });
    await expect(replyToStory(c.id, s.id, { text: "hey" })).rejects.toThrow(/isn't taking replies/);
    expect((await storyRingOf(c.id, a.username))!.stories[0].canReply).toBe(false);
    await saveStorySettings(a.id, { replies: "off" });
    await expect(replyToStory(b.id, s.id, { text: "hey" })).rejects.toThrow();
    // Sending it on works only for someone who can already see it.
    const d = await join("dee"); await befriend(b, d);
    expect((await shareToPeople(b.id, [d.username, c.username], { kind: "story", id: s.id })).sent).toEqual([c.username]);
    expect((await inbox(c.id)).chats.length + (await inbox(c.id)).requests.length).toBe(1);
    await (await db()).query("update messages set share = jsonb_set(share, '{expires}', '\"2020-01-01T00:00:00Z\"')");
    expect((await getThread(a.id, b.username)).messages[0].share!.image).toBeUndefined();
    await expire(s.id);
    await expect(sendMessage(b.id, a.username, { share: { kind: "story", id: s.id } })).rejects.toThrow(/any more/);
  });

  it("mentions friends only, tells them, and lets them add it to their own story", async () => {
    const [a, b, c] = [await join("ann"), await join("bo"), await join("cy")];
    await befriend(a, b);
    await expect(createStory(a.id, { path: await file(a.id), stickers: [{ kind: "mention", username: c.username }] })).rejects.toThrow(/mention friends/);
    expect((await searchForStory(a.id, "people", "")).map((p) => p.id)).toEqual([b.username]);
    const s = await createStory(a.id, { path: await file(a.id), stickers: [{ kind: "mention", username: b.username.toUpperCase() }] });
    expect((await listNotifications(b.id)).items[0].title).toBe(`${a.username} mentioned you in their story`);
    expect((await storyRingOf(b.id, a.username))!.stories[0].mentionsMe).toBe(true);
    expect((await storySource(b.id, { story: s.id }))?.credit).toBe(a.username);
    expect(await storySource(c.id, { story: s.id })).toBeNull();
    // A mention lets you see a close friends story, but not pass it on.
    const close = await createStory(a.id, { path: await file(a.id), audience: "close", stickers: [{ kind: "mention", username: b.username }] });
    expect(await sees(b, close.id)).toBe(true);
    expect(await storySource(b.id, { story: close.id })).toBeNull();
  });

  it("places are real and words on stickers are checked", async () => {
    const a = await join("ann");
    const [p] = await (await db()).query("select id, title from activities where status = 'published' and id like 'ldn\\_%' order by id limit 1");
    const s = await createStory(a.id, { path: await file(a.id), stickers: [{ kind: "place", activityId: p.id, title: "Fake name" }, { kind: "place", activityId: "nope" }] });
    expect(s.stickers).toHaveLength(1);
    expect(s).toMatchObject({ activityId: p.id, stickers: [{ title: p.title }] });
    expect((await searchForStory(a.id, "places", p.title.slice(0, 8))).map((x) => x.id)).toContain(p.id);
    await expect(createStory(a.id, { path: await file(a.id), stickers: [{ kind: "text", text: "kill yourself" }] })).rejects.toThrow();
  });

  it("photo stories go to a private archive; videos and opted-out ones are cleaned up", async () => {
    const [a, b] = [await join("ann"), await join("bo")];
    await befriend(a, b);
    const [p1, p2, p3] = [await file(a.id), await file(a.id, "video/mp4"), await file(a.id)];
    const photo = await createStory(a.id, { path: p1 });
    const video = await createStory(a.id, { path: p2 });
    await saveStorySettings(a.id, { archive: false });
    const off = await createStory(a.id, { path: p3 });
    for (const s of [photo, video, off]) await expire(s.id, 2);
    await createStory(a.id, { path: await file(a.id) }); // cleans up
    expect((await storyArchive(a.id)).map((s) => s.id)).toEqual([photo.id]);
    expect(await storyArchive(b.id)).toEqual([]);
    expect([await objectExists(p1), await objectExists(p2), await objectExists(p3)]).toEqual([true, false, false]);
    expect(await sees(b, photo.id)).toBe(false);
  });
});
