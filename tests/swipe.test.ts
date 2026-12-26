import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { addDays, cityToday } from "@/lib/dates";
import { getPlan } from "@/lib/friends";
import { sendMessage } from "@/lib/messages";
import { listNotifications } from "@/lib/notifications";
import { newGuestKey } from "@/lib/planGuests";
import { exportMyData, getPreferences, listBoard, saveToBoard, signup } from "@/lib/services";
import { answerCard, todayStack, undoCard } from "@/lib/swipe";
import { cardsByKey, pickStack } from "@/lib/swipeDeck";
import { letGo, oneToDo, STACK_SIZE, type SwipeCard } from "@/lib/swipeKinds";
import { answerStack, createStack, joinStack, planMatch, stackView, undoStack } from "@/lib/swipeTogether";

const person = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });
const card = (key: string, o: Partial<SwipeCard> = {}): SwipeCard => ({ key, kind: "place", title: key, photo: `https://x.test/${key}.jpg`, line: "", about: "", facts: [], steps: [], href: "/", category: "food", tags: [], soon: true, ...o });

describe("letting go of a card", () => {
  it("needs distance or a flick, and lets people change their mind", () => {
    expect(letGo(150, 0, 380)).toBe("yes");
    expect(letGo(-150, 0, 380)).toBe("no");
    expect(letGo(40, 0, 380)).toBeNull();
    expect(letGo(40, 0.9, 380)).toBe("yes");
    expect(letGo(-40, -0.9, 380)).toBe("no");
    expect(letGo(160, -0.6, 380)).toBeNull();
    expect(letGo(0, 0, 380)).toBeNull();
  });
  it("picks something dated this week, then something doable", () => {
    const a = card("a", { soon: false }), b = card("b"), e = card("e", { startsOn: "2030-01-03" }), far = card("f", { startsOn: "2030-02-01" });
    expect(oneToDo([a, b, e], "2030-01-01", "2030-01-08")).toBe(e);
    expect(oneToDo([a, far, b], "2030-01-01", "2030-01-08")).toBe(b);
    expect(oneToDo([], "2030-01-01", "2030-01-08")).toBeUndefined();
  });
});

describe("a stack", () => {
  it("mixes kinds, never repeats a photo and stops at ten", () => {
    const kinds = ["place", "event", "hobby", "food", "skill"] as const;
    const pool = Array.from({ length: 60 }, (_, i) => card(`c${i}`, { kind: kinds[i % 5], category: `k${i % 7}`, photo: `https://x.test/${i % 30}.jpg` }));
    const s = pickStack(pool, "all");
    expect(s.length).toBe(STACK_SIZE);
    expect(new Set(s.map((c) => c.photo)).size).toBe(STACK_SIZE);
    expect(new Set(s.map((c) => c.kind)).size).toBe(5);
    expect(pickStack(pool, "food").every((c) => c.kind === "food")).toBe(true);
    expect(pickStack(pool.slice(0, 2), "all").length).toBe(2);
  });
});

describe("swiping alone", () => {
  beforeEach(freshDB);

  it("right saves, left skips, both can be taken back, and the day ends at ten", async () => {
    const a = await person("ann");
    const s = await todayStack(a.id, "london", "all");
    expect(s.left.length).toBe(STACK_SIZE);
    expect(s.kept).toBe(true);
    const idea = s.left.find((c) => c.kind !== "event")!, event = s.left.find((c) => c.kind === "event");
    const before = (await getPreferences(a.id)).learned[`cat:${idea.category}`] ?? 0;
    const r = await answerCard(a.id, { card: idea.key, yes: true, mix: "all" });
    expect(r.fresh).toBe(true);
    expect((await listBoard(a.id)).map((b) => b.id)).toEqual([r.itemId]);
    await undoCard(a.id, { card: idea.key, yes: true, itemId: r.itemId });
    expect(await listBoard(a.id)).toEqual([]);
    expect((await getPreferences(a.id)).learned[`cat:${idea.category}`] ?? 0).toBeCloseTo(before);
    if (event) {
      const e = await answerCard(a.id, { card: event.key, yes: true, mix: "all" });
      const again = await answerCard(a.id, { card: event.key, yes: true, mix: "all" });
      expect(again).toEqual({ itemId: e.itemId, fresh: false });
      expect((await listBoard(a.id)).length).toBe(1);
      expect((await listBoard(a.id))[0].links[0]).toContain(event.href);
    }
    for (let n = 0; n < STACK_SIZE; n++) {
      const [next] = (await todayStack(a.id, "london", "all")).left;
      if (!next) break;
      await answerCard(a.id, { card: next.key, yes: false, mix: "all" });
    }
    const end = await todayStack(a.id, "london", "all");
    expect(end.left).toEqual([]);
    expect(end.answered.length).toBe(STACK_SIZE);
    expect((await todayStack(a.id, "london", "food")).left.length).toBeGreaterThan(0);
    expect((await exportMyData(a.id) as any).swiping.alone.length).toBe(STACK_SIZE);
  });

  it("starts with the card they were looking at, once, and ignores a made-up one", async () => {
    const a = await person("ann");
    const usual = (await todayStack(a.id, "london", "all")).left;
    const wanted = usual[6];
    const s = await todayStack(a.id, "london", "all", { first: wanted.key });
    expect(s.left[0].key).toBe(wanted.key);
    expect(s.left.length).toBe(STACK_SIZE);
    expect(new Set(s.left.map((c) => c.key)).size).toBe(STACK_SIZE);
    // One that isn't in today's ten at all.
    const other = (await todayStack(a.id, "london", "food")).left.find((c) => !usual.some((x) => x.key === c.key))!;
    const o = await todayStack(a.id, "london", "all", { first: other.key });
    expect([o.left[0].key, o.left.length]).toEqual([other.key, STACK_SIZE]);
    expect((await todayStack(a.id, "london", "all", { first: "activity:nope" })).left.map((c) => c.key)).toEqual(usual.map((c) => c.key));
    // Answered already: reloading the same address doesn't bring it back.
    await answerCard(a.id, { card: wanted.key, yes: false, mix: "all" });
    expect((await todayStack(a.id, "london", "all", { first: wanted.key })).left.some((c) => c.key === wanted.key)).toBe(false);
  });

  it("never touches an older save, someone else's board or a made-up card", async () => {
    const a = await person("ann"), b = await person("bo");
    const c = (await todayStack(a.id, "london", "places")).left[0];
    const id = c.key.slice(9);
    const old = await saveToBoard(a.id, id, "planning");
    const r = await answerCard(a.id, { card: c.key, yes: true, mix: "places" });
    expect(r).toEqual({ itemId: old.id, fresh: false });
    expect((await listBoard(a.id))[0].state).toBe("planning");
    await undoCard(b.id, { card: c.key, yes: true, itemId: old.id });
    expect((await listBoard(a.id)).length).toBe(1);
    await expect(answerCard(a.id, { card: "activity:nope", yes: true, mix: "all" })).rejects.toThrow(/isn't available/);
  });

  it("works before the database update, with friends switched off", async () => {
    const a = await person("ann");
    await (await db()).query("drop table swipe_answers, swipe_people, swipe_stacks, swipe_seen");
    const s = await todayStack(a.id, "london", "all");
    expect(s.kept).toBe(false);
    expect((await answerCard(a.id, { card: s.left[0].key, yes: true, mix: "all" })).itemId).toBeTruthy();
    await expect(createStack(a.id, { cards: s.left.map((c) => c.key) })).rejects.toThrow(/switched on/);
    expect(await exportMyData(a.id)).toBeTruthy();
  });
});

describe("swiping with friends", () => {
  beforeEach(freshDB);

  async function two() {
    const a = await person("ann"), b = await person("bo");
    const cards = (await todayStack(a.id, "london", "places")).left.map((c) => c.key);
    await answerCard(a.id, { card: cards[0], yes: true, mix: "places" });
    await answerCard(a.id, { card: cards[1], yes: false, mix: "places" });
    const s = await createStack(a.id, { cards });
    return { a, b, cards, s };
  }

  it("carries your answers over and shows matches, never skips", async () => {
    const { a, b, cards, s } = await two();
    expect((await stackView({ userId: a.id }, s.id))!.left.length).toBe(cards.length - 2);
    expect(await stackView({ userId: b.id }, s.id)).toBeNull();
    expect(await stackView({ userId: b.id }, s.id, "wrong")).toBeNull();
    const peek = (await stackView({ userId: b.id }, s.id, s.code))!;
    expect([peek.joined, peek.left, peek.people, peek.code]).toEqual([false, [], [], undefined]);
    await expect(joinStack({ userId: b.id }, s.id, { code: "wrong" })).rejects.toThrow();
    await joinStack({ userId: b.id }, s.id, { code: s.code });
    const r = await answerStack({ userId: b.id }, s.id, { card: cards[0], yes: true });
    expect(r.match).toMatchObject({ yes: 2, names: ["ann"] });
    expect((await answerStack({ userId: b.id }, s.id, { card: cards[1], yes: true })).match).toBeUndefined();
    const seen = (await stackView({ userId: b.id }, s.id))!;
    expect(seen.matches.map((m) => m.card.key)).toEqual([cards[0]]);
    // Nothing anyone gets says that ann skipped the second card.
    expect(JSON.stringify(seen)).not.toMatch(/"yes":false|skipped/);
    await undoStack({ userId: b.id }, s.id, { card: cards[0], yes: true, itemId: r.itemId });
    expect((await stackView({ userId: b.id }, s.id))!.matches).toEqual([]);
  });

  it("tells the others once when someone finishes, and a match becomes one plan for everyone", async () => {
    const { a, b, cards, s } = await two();
    await joinStack({ userId: b.id }, s.id, { code: s.code });
    await expect(planMatch(b.id, s.id, { card: cards[0] })).rejects.toThrow(/match/);
    for (const c of cards) await answerStack({ userId: b.id }, s.id, { card: c, yes: c === cards[0] });
    const notes = (await listNotifications(a.id)).items.filter((n) => n.kind === "match" && n.url === `/swipe/${s.id}`);
    expect(notes.length).toBe(1);
    expect(notes[0].title).toMatch(/You and bo both said yes/);
    // They don't follow each other, but swiping together is enough to plan together.
    const { url } = await planMatch(b.id, s.id, { card: cards[0], date: addDays(cityToday(), 2) });
    expect((await planMatch(a.id, s.id, { card: cards[0] })).url).toBe(url);
    const plan = (await getPlan(url.split("/").pop()!, a.id))!;
    expect(plan.members.map((m) => m.username).sort()).toEqual([a.username, b.username].sort());
    expect(plan.planDate).toBe(addDays(cityToday(), 2));
  });

  it("lets a friend join with a first name, and only on their own device", async () => {
    const { a, cards, s } = await two();
    const key = newGuestKey();
    await expect(joinStack({ guestKey: key }, s.id, { code: s.code, name: "" })).rejects.toThrow(/first name/);
    await joinStack({ guestKey: key }, s.id, { code: s.code, name: "Sam" });
    expect((await answerStack({ guestKey: key }, s.id, { card: cards[0], yes: true })).match?.names).toEqual(["ann"]);
    await expect(answerStack({ guestKey: newGuestKey() }, s.id, { card: cards[0], yes: true })).rejects.toThrow();
    await expect(answerStack({}, s.id, { card: cards[0], yes: true })).rejects.toThrow();
    expect((await stackView({ userId: a.id }, s.id))!.people.map((p) => p.name)).toEqual(["ann", "Sam"]);
    await planMatch(a.id, s.id, { card: cards[0] });
    expect((await stackView({ guestKey: key }, s.id))!.matches[0].planUrl).toMatch(/^\/s\//);
  });

  it("keeps blocked people apart and counts people without naming them in a group", async () => {
    const { a, b, cards, s } = await two();
    const c = await person("cy");
    for (const p of [b, c]) await joinStack({ userId: p.id }, s.id, { code: s.code });
    await setBlock(b.id, c.username, true);
    await answerStack({ userId: b.id }, s.id, { card: cards[2], yes: true });
    expect((await answerStack({ userId: c.id }, s.id, { card: cards[2], yes: true })).match).toBeUndefined();
    expect((await stackView({ userId: c.id }, s.id))!.people.map((p) => p.name)).toEqual(["ann", "cy"]);
    await answerStack({ userId: b.id }, s.id, { card: cards[0], yes: true });
    const r = await answerStack({ userId: a.id }, s.id, { card: cards[2], yes: true });
    expect(r.match).toMatchObject({ yes: 3 });
    expect(r.match!.names).toBeUndefined();
  });

  it("can be sent in a chat by someone in it, and closes after a week", async () => {
    const { a, b, cards, s } = await two();
    const m = await sendMessage(a.id, b.username, { share: { kind: "swipe", id: s.id } });
    expect(m.share?.url).toBe(`/swipe/${s.id}?code=${s.code}`);
    await expect(sendMessage(b.id, a.username, { share: { kind: "swipe", id: s.id } })).rejects.toThrow();
    await (await db()).query("update swipe_stacks set ends_at = now() - interval '1 hour' where id = $1", [s.id]);
    await expect(joinStack({ userId: b.id }, s.id, { code: s.code })).rejects.toThrow(/closed/);
    await expect(answerStack({ userId: a.id }, s.id, { card: cards[3], yes: true })).rejects.toThrow(/closed/);
    expect((await cardsByKey(["activity:nope", cards[0]])).size).toBe(1);
  });
});
