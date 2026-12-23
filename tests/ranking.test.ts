import { matchPhrase, phrasesIn } from "@/lib/phrases";
import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { setBlock } from "@/lib/blocks";
import { setRsvp } from "@/lib/cityEvents";
import { addDays, cityToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { setGoing } from "@/lib/going";
import { orderPosts } from "@/lib/rankPosts";
import { hasRealPhoto, photosFirst } from "@/lib/recommend";
import { addReflection, allPublished, forgetLearned, getFeed, getLearned, getPreferences, recordFeedback, savePreferences, saveToBoard, signup, updateBoardItem } from "@/lib/services";
import { friendPicks, setBoardVisibility } from "@/lib/sharing";
import { createPost, setFollow, setLike } from "@/lib/social";
import { answerCard, todayStack, undoCard } from "@/lib/swipe";
import { createUpload, writeLocal } from "@/lib/storage";
import { fade, FITS, HALF_LIFE_DAYS, learn, learnedList, rankEvents, tasteOf } from "@/lib/taste";
import { topicsOf } from "@/lib/topics";
import type { Category, PostView } from "@/lib/types";

const person = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });
const befriend = async (a: { id: string; username: string }, b: { id: string; username: string }) => { await setFollow(a.id, b.username, true); await setFollow(b.id, a.username, true); };
async function post(userId: string, activityId: string) {
  const t = await createUpload(userId, "image/jpeg", 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return createPost(userId, { path: t.path, caption: "Tuesday", rightsConfirmed: true, activityId });
}
const blank = () => ({ interests: [] as Category[], learned: {} as Record<string, number>, curiousAbout: "", typicalDay: "" });
const isTopic = (t: string) => (a: { tags?: string[]; title?: string }) => (topicsOf(a) as string[]).includes(t);

describe("topics", () => {
  it("sees through the different names for one hobby", () => {
    for (const a of [{ tags: ["pok-mon-cards"], title: "Pokanada" }, { tags: ["trading card shop"], title: "X" }, { tags: [], title: "London Sports Card Show" }]) expect(topicsOf(a)).toContain("cards");
    expect(topicsOf({ tags: ["boxing gym"], title: "X" })).toEqual(["combat"]);
    expect(topicsOf({ tags: ["muay-thai"], title: "Muay Thai for beginners" })).toEqual(["combat"]); // not Thai food
  });
  it("isn't fooled by examples in brackets or one broad tag among others", () => {
    expect(topicsOf({ tags: ["sports-cards"], title: "Sports cards (hockey, basketball)" })).toEqual(["cards"]);
    expect(topicsOf({ tags: ["music"], title: "Kameron Marlowe" })).toEqual(["livemusic"]);
    expect(topicsOf({ tags: ["classes", "spin", "music"], title: "Rhythm riding" })).not.toContain("livemusic");
  });
});

describe("taste", () => {
  const gym = { category: "movement", tags: ["boxing gym"], title: "A boxing gym" }, golf = { category: "movement", tags: ["golf-course"], title: "A golf course" };
  it("a save says a lot about its topic and little about the rest of the area", () => {
    const p = blank();
    learn(p, gym, "save");
    expect(tasteOf(gym, p).score).toBeGreaterThan(tasteOf(golf, p).score * 3);
  });
  it("doing beats planning, planning beats saving, saving beats looking, and a skip is milder than Not for me", () => {
    const after = (s: Parameters<typeof learn>[2]) => { const p = blank(); learn(p, gym, s); return tasteOf(gym, p).score; };
    const order = (["went", "plan", "save", "view"] as const).map(after);
    expect([...order].sort((a, b) => b - a)).toEqual(order);
    expect(after("skip")).toBeLessThan(0);
    expect(after("not_for_me")).toBeLessThan(after("skip") * 3);
  });
  it("undo takes back exactly what was learned", () => {
    const p = blank();
    learn(p, gym, "save");
    learn(p, gym, "save", true);
    expect(Object.values(p.learned).every((v) => Math.abs(v) < 1e-9)).toBe(true);
  });
  it("fades over months, but not between two pages", () => {
    const now = Date.parse("2026-12-23T12:00:00Z"), ago = (d: number) => new Date(now - d * 864e5).toISOString();
    expect(fade({ "topic:golf": 2 }, ago(HALF_LIFE_DAYS), now)["topic:golf"]).toBeCloseTo(1);
    expect(fade({ "topic:golf": 2 }, ago(0.001), now)).toEqual({ "topic:golf": 2 });
    expect(fade({ "topic:golf": 0.1 }, ago(900), now)).toEqual({});
  });
  it("shows what it learned in plain words only", () => {
    const l = learnedList({ "topic:combat": 2, "cat:food": -0.6, "tag:osm-listing": 3, "topic:nope": 3, "cat:x": 2, "topic:golf": 0.1 });
    expect(l.map((x) => [x.label, x.more, x.strong])).toEqual([["Boxing and martial arts", true, true], ["Food & cooking", false, false]]);
  });
});

describe("events and posts", () => {
  const today = "2027-01-04";
  const ev = (id: string, days: number, o: object) => ({ id, startsOn: addDays(today, days), category: "creative", tags: [] as string[], title: id, ...o });
  it("events that fit come first, sooner ones win a tie, and one kind doesn't fill the top", () => {
    const p = blank();
    learn(p, { category: "nightlife", tags: ["comedy"], title: "Stand-up" }, "plan");
    const comedy = (n: number) => ev(`c${n}`, n, { category: "nightlife", tags: ["comedy"] });
    const list = [ev("jazz", 1, { tags: ["jazz"] }), comedy(9), comedy(2), comedy(3), comedy(4), ev("talk", 2, { category: "learning" })];
    const r = rankEvents(list, p, { today });
    expect(r[0].event.id).toBe("c2");
    expect(r[0].fit).toBeGreaterThan(FITS / 2);
    expect(r[0].why).toMatch(/comedy/i);
    expect(r.length).toBe(list.length);
  });
  it("posts about their thing rise, samples stay last, and one person doesn't take over", () => {
    const now = Date.parse("2027-01-04T12:00:00Z");
    const post = (id: string, userId: string, days: number, o: Partial<PostView> = {}) => ({ id, userId, createdAt: new Date(now - days * 864e5).toISOString(), mediaKind: "image", isDemo: false, caption: "", ...o }) as PostView;
    const p = blank();
    for (let i = 0; i < 3; i++) learn(p, { category: "creative", tags: ["pottery"], title: "Pottery" }, "save");
    const posts = [post("new", "a", 0), post("pot", "b", 4), post("a2", "a", 0.1), post("a3", "a", 0.2), post("other", "c", 0.5), post("demo", "d", 0, { isDemo: true })];
    const about = new Map([["pot", { category: "creative", tags: ["pottery"], title: "" }]]);
    const ids = orderPosts(posts, about, p, new Set(), now).map((x) => x.id);
    expect(ids[0]).toBe("pot");
    expect(ids.at(-1)).toBe("demo");
    expect(ids.indexOf("other")).toBeLessThan(ids.indexOf("a3"));
  });
});

describe("the feed", () => {
  beforeEach(freshDB);

  it("a few saves bring their hobby to the top, and something new stays in the mix", async () => {
    const u = await person("boxer");
    await savePreferences(u.id, { interests: ["movement"], onboarded: true });
    const top = async () => photosFirst(await getFeed(u.id)).slice(0, 12);
    const boxing = isTopic("combat");
    const before = (await top()).filter((r) => boxing(r.activity)).length;
    for (const a of (await allPublished()).filter((x) => boxing(x)).slice(0, 3)) await saveToBoard(u.id, a.id);
    const after = await top();
    expect(after.filter((r) => boxing(r.activity)).length).toBeGreaterThanOrEqual(Math.max(5, before + 2));
    expect(after.filter((r) => r.slot === "surprise").length).toBeGreaterThanOrEqual(2);
    expect(after.filter((r) => boxing(r.activity)).length).toBeLessThanOrEqual(9);
  });

  it("the mix holds for the cards with a photo, which are the ones people see", async () => {
    const u = await person("mix");
    await savePreferences(u.id, { interests: ["collecting"], onboarded: true });
    const shown = (await getFeed(u.id)).filter((r) => hasRealPhoto(r.activity.media)).slice(0, 12);
    expect(shown.filter((r) => r.slot === "surprise").length).toBeLessThanOrEqual(3);
  });

  it("trying something counts, and hating it counts against it", async () => {
    const [a, b] = [await person("a"), await person("b")];
    const id = (await allPublished()).find(isTopic("pottery"))!.id;
    const learned = async (u: string) => (await getPreferences(u)).learned["topic:pottery"] ?? 0;
    for (const u of [a, b]) { const it = await saveToBoard(u.id, id); const was = await learned(u.id); await updateBoardItem(u.id, it.id, { state: "tried" }); expect(await learned(u.id)).toBeGreaterThan(was); await addReflection(u.id, { boardItemId: it.id, enjoyment: u === a ? 5 : 1, wouldDoAgain: u === a, text: "" }); }
    expect(await learned(a.id)).toBeGreaterThan((await learned(b.id)) + 1);
  });

  it("saying you're going to an event teaches it once, and changing your mind takes it back", async () => {
    const u = await person("ev");
    const [e] = await (await db()).query("select id from city_events where status = 'published' and tags @> '[\"comedy\"]'::jsonb limit 1");
    const l = async () => (await getPreferences(u.id)).learned["topic:comedy"] ?? 0;
    await setRsvp(u.id, e.id, "going");
    const once = await l();
    await setRsvp(u.id, e.id, "going");
    expect(await l()).toBeCloseTo(once);
    expect(once).toBeGreaterThan(0.5);
    await setRsvp(u.id, e.id, null);
    expect(await l()).toBeCloseTo(0);
  });

  it("swiping right on an event teaches it, and taking it back undoes that", async () => {
    const u = await person("sw");
    const card = (await todayStack(u.id, "london", "events")).left.find((c) => topicsOf(c).length)!;
    const key = `topic:${topicsOf(card)[0]}`;
    const l = async () => (await getPreferences(u.id)).learned[key] ?? 0;
    const r = await answerCard(u.id, { card: card.key, yes: true, mix: "events" });
    expect(await l()).toBeGreaterThan(0.3);
    await undoCard(u.id, { card: card.key, yes: true, itemId: r.itemId });
    expect(await l()).toBeCloseTo(0);
  });

  it("liking someone's post teaches its topic, unliking takes it back, and your own teaches nothing", async () => {
    const [me, sam] = [await person("me"), await person("sam")];
    const id = (await allPublished()).find((a) => topicsOf(a).join() === "pottery")!.id;
    const l = async (u: string) => (await getPreferences(u)).learned["topic:pottery"] ?? 0;
    const p = await post(sam.id, id);
    await setLike(me.id, p.id, true);
    await setLike(me.id, p.id, true);
    await setLike(sam.id, p.id, true);
    expect(await l(me.id)).toBeCloseTo(0.25);
    expect(await l(sam.id)).toBe(0);
    await setLike(me.id, p.id, false);
    expect(await l(me.id)).toBeCloseTo(0);
  });

  it("forgetting one thing leaves the rest", async () => {
    const u = await person("f");
    const all = await allPublished();
    await saveToBoard(u.id, all.find(isTopic("pottery"))!.id);
    await saveToBoard(u.id, all.find((a) => topicsOf(a).join() === "combat")!.id);
    expect((await getLearned(u.id)).map((l) => l.key)).toEqual(expect.arrayContaining(["topic:pottery", "topic:combat"]));
    const left = (await forgetLearned(u.id, "topic:pottery")).map((l) => l.key);
    expect(left).toContain("topic:combat");
    expect(left).not.toContain("topic:pottery");
    await forgetLearned(u.id, "interests"); // not something that can be forgotten
    expect((await getLearned(u.id)).map((l) => l.key)).toEqual(left);
  });
});

describe("friends' plans", () => {
  beforeEach(freshDB);

  it("only what a friend openly shared moves anything, and nobody is named", async () => {
    const [me, sam, stranger] = [await person("me"), await person("sam"), await person("stranger")];
    await befriend(me, sam);
    const ids = (await getFeed(me.id)).filter((r) => r.slot !== "surprise").slice(10, 14).map((r) => r.activity.id);
    const score = async (id: string) => (await getFeed(me.id)).find((r) => r.activity.id === id)!;
    const was = (await score(ids[0])).score;
    const night = addDays(cityToday(), 2);

    // A private board and a private night change nothing.
    await saveToBoard(sam.id, ids[0]);
    await setGoing(sam.id, { activityId: ids[1], night, visibility: "private" });
    await setBoardVisibility(stranger.id, "public");
    await saveToBoard(stranger.id, ids[2]);
    let f = await friendPicks(me.id);
    expect([f.activities.size, f.events.size]).toEqual([0, 0]);
    expect((await score(ids[0])).score).toBeCloseTo(was);

    // Shared with friends: up it goes, saying why without saying who.
    await setBoardVisibility(sam.id, "friends");
    const now = await score(ids[0]);
    expect(now.score).toBeGreaterThan(was + 0.4);
    const why = (await getFeed(me.id)).flatMap((r) => r.reasons).join(" ");
    expect(why).toMatch(/board a friend shares/);
    expect(why).not.toMatch(/\bsam\b/i);

    // Blocking ends it.
    await setBlock(me.id, sam.username, true);
    f = await friendPicks(me.id);
    expect(f.activities.size).toBe(0);
  });

  it("can't lift something they said no to", async () => {
    const [me, sam] = [await person("me"), await person("sam")];
    await befriend(me, sam);
    await setBoardVisibility(sam.id, "friends");
    await saveToBoard(sam.id, "act_002");
    await recordFeedback(me.id, "act_002", "not_for_me");
    expect((await getFeed(me.id)).some((r) => r.activity.id === "act_002")).toBe(false);
  });
});

describe("what people type", () => {
  const says = (typed: string, listing: string) => matchPhrase(phrasesIn(typed), listing);
  it("reads phrases, not loose words", () => {
    expect(says("live music", "Jack's Live Bait fishing")).toBeUndefined();
    expect(says("live music", "Open mic night live-music")).toBe("live music");
    expect(says("live music", "Music trivia")).toBe("music");
    expect(says("I want to try hiking and pottery", "Pottery wheel class")).toBe("pottery");
    expect(says("work, then the gym", "Work-friendly cafe")).toBeUndefined();
    expect(says("", "Anything")).toBeUndefined();
  });
});
