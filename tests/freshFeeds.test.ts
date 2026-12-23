import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { freshDB } from "./helpers";
import { shownBefore } from "@/lib/analytics";
import { db } from "@/lib/db";
import { mixMedia } from "@/lib/homeMix";
import { homeIdea } from "@/lib/homeMore";
import { NO_FILTERS } from "@/lib/reelFilters";
import { freshOrder, reelsPage, type ReelItem } from "@/lib/reels";
import { bestCard, EVERY } from "@/lib/reelSuggestions";
import { topicsOf } from "@/lib/topics";
import type { SwipeCard } from "@/lib/swipeKinds";
import { getFeed, savePreferences, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { stepBack, visitStart } from "@/lib/visits";

const MIN = 60_000, HOUR = 60 * MIN;
const join = async (name: string) => (await signup({ email: `${name}@test.dev`, name, password: "test-pass-1" })) as unknown as { id: string; username: string };
const show = async (userId: string, ids: string[], hoursAgo = 0) => {
  for (const id of ids) await (await db()).query("insert into events (id, user_id, type, activity_id, created_at) values ($1,$2,'impression',$3, now() - make_interval(mins => $4))", [crypto.randomUUID(), userId, id, Math.round(hoursAgo * 60)]);
};
const top = async (id: string, refreshedAt = 0) => (await getFeed(id, "london", refreshedAt)).filter((r) => homeIdea(r.activity)).slice(0, 24).map((r) => r.activity.id);
const shared = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).length;

describe("visits", () => {
  it("a visit goes back to the last half-hour gap", () => {
    const now = 100 * HOUR;
    expect(visitStart([], now)).toBe(now);
    expect(visitStart([now - 5 * MIN, now - 25 * MIN, now - 50 * MIN, now - 3 * HOUR], now)).toBe(now - 50 * MIN);
    expect(visitStart([now - 40 * MIN], now)).toBe(now);
  });
  it("being shown wears off", () => {
    const now = Date.now();
    expect(stepBack(undefined, now)).toBe(0);
    expect(stepBack(now - 4 * 24 * HOUR, now)).toBeCloseTo(stepBack(now, now) / 2);
  });
});

describe("a fresh feed", () => {
  beforeAll(freshDB);

  it("holds still during a visit, and is mostly new on the next one or after a refresh", async () => {
    const u = await join("mia");
    await savePreferences(u.id, { interests: ["food", "creative"], onboarded: true });
    const first = await top(u.id);
    await show(u.id, first, 0.1);
    expect(await top(u.id)).toEqual(first);
    expect(Object.keys(await shownBefore(u.id))).toHaveLength(0);
    const refreshed = await top(u.id, Date.now());
    expect(shared(first, refreshed)).toBeLessThan(8);
    await (await db()).query("update events set created_at = created_at - interval '5 hours' where user_id = $1", [u.id]);
    const later = await top(u.id);
    expect(shared(first, later)).toBeLessThan(8);
    // Still about what they like.
    const cats = new Map((await getFeed(u.id)).map((r) => [r.activity.id, r.activity.category]));
    const liked = (ids: string[]) => ids.filter((i) => ["food", "creative"].includes(cats.get(i)!)).length;
    expect(liked(later)).toBeGreaterThanOrEqual(liked(first) - 3);
  });
  it("one person's history never touches another's", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    const before = await top(b.id);
    await show(a.id, before, 5);
    expect(await top(b.id)).toEqual(before);
  });
});

describe("Home's first video", () => {
  it("is never a post they've watched", () => {
    const post = (id: string, watched: boolean) => ({ kind: "post", key: id, watched, saved: false, skills: [], post: { id, createdAt: new Date().toISOString(), author: { id: "x" } } }) as never;
    expect(mixMedia([post("old", true), post("new", false)], [], { viewerId: "me", today: "2026-12-23" })[0].key).toBe("new");
  });
});

describe("Reels is members' posts", () => {
  let me: { id: string }, ann: { id: string };
  const page = (o: Partial<Parameters<typeof reelsPage>[1]> = {}) => reelsPage(me.id, { tab: "reels", filters: NO_FILTERS, city: "london", ...o });
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-23T18:00:00Z") });
    await freshDB();
    me = await join("mia"); ann = await join("ann");
    await (await db()).query("update users set review_status = 'ok' where id = $1", [ann.id]);
    for (const [id, by] of [["p1", ann.id], ["p2", ann.id], ["mine", me.id]]) await (await db()).query("insert into posts (id, user_id, media_kind, media_url, created_at) values ($1,$2,'image','https://images.unsplash.com/x?w=1', $3)", [id, by, id === "mine" ? "2026-12-20T00:00:00Z" : "2026-12-23T12:00:00Z"]);
  });
  afterAll(() => { vi.useRealTimers(); });

  it("only shows posts while there are few: new ones, then watched ones and your own", async () => {
    await (await db()).query("insert into post_views (post_id, viewer_id, day) values ('p1', $1, '2026-12-23')", [me.id]);
    const p = await page();
    expect(p.items.every((i) => i.kind === "post")).toBe(true);
    expect(p.items[0].key).toBe("p2");
    expect(p.items.slice(1).map((i) => i.key).sort()).toEqual(["mine", "p1"]);
  });
  it("a post opened from a link still comes first", async () => {
    expect((await page({ startId: "p1" })).items[0].key).toBe("p1");
  });
  it("knows who you already follow", async () => {
    const followed = async () => (await page()).items.flatMap((i) => (i.kind === "post" && i.post.author.id === ann.id ? [i.following] : []));
    expect(await followed()).toEqual([false, false]);
    await setFollow(me.id, "ann", true);
    expect(await followed()).toEqual([true, true]);
    await setFollow(me.id, "ann", false);
    expect(await followed()).toEqual([false, false]);
  });
  it("filters and the Friends tab only show what was asked for", async () => {
    expect((await page({ filters: { ...NO_FILTERS, doable: true } })).items.every((i) => i.kind === "post")).toBe(true);
    expect((await page({ tab: "friends" })).items.some((i) => i.kind === "lively")).toBe(false);
  });
  it("puts one thing to plan in every tenth place, never a video from outside, and never the same one twice", async () => {
    for (let n = 0; n < 28; n++) await (await db()).query("insert into posts (id, user_id, media_kind, media_url, created_at) values ($1,$2,'image','https://images.unsplash.com/x?w=1','2026-12-23T11:00:00Z')", [`x${n}`, ann.id]);
    const { items } = await page();
    const at = items.flatMap((i, n) => (i.kind === "lively" ? [n + 1] : []));
    expect(at).toEqual([EVERY, EVERY * 2, EVERY * 3]);
    expect(items.every((i) => i.kind === "post" || i.kind === "lively")).toBe(true);
    const cards = items.flatMap((i) => (i.kind === "lively" ? [i] : []));
    expect(new Set(cards.map((c) => c.idea.title)).size).toBe(3);
    for (const c of cards) expect(c.image && c.idea.title && c.idea.href && c.label).toBeTruthy();
    // One of the three is somewhere to take someone.
    expect(cards[1]).toMatchObject({ label: "Make it a date", ask: expect.stringMatching(/^\/plan\/date\?(activity|event)=/) });
    expect((await page({ filters: { ...NO_FILTERS, following: true } })).items.some((i) => i.kind === "lively")).toBe(false);
  });
  it("a refresh always changes what's at the top, even when they've seen everything", () => {
    const k = (...xs: string[]) => xs.map((key) => ({ key })), keys = (xs: { key: string }[]) => xs.map((x) => x.key);
    for (let since = 1; since < 40; since++) {
      const seen = freshOrder([], k("a", "b", "c"), { since, from: "a" });
      expect(seen[0].key).not.toBe("a");
      expect(keys(seen).sort()).toEqual(["a", "b", "c"]);
      expect(keys(freshOrder(k("n"), k("a", "b"), { since, from: "a" }))[0]).toBe("n");
      expect(keys(freshOrder(k("n", "m"), k("a"), { since, from: "n" }))).toEqual(["m", "n", "a"]);
      expect(keys(freshOrder(k("n"), k("a", "b"), { since, from: "n" })).at(-1)).toBe("n");
    }
    expect(keys(freshOrder(k("n"), k("a", "b"), {}))).toEqual(["n", "a", "b"]);
    expect(keys(freshOrder([], k("a"), { since: 1, from: "a" }))).toEqual(["a"]);
  });
  it("goes with what they've been scrolling, over what ranks a little higher", () => {
    const card = (id: string, tags: string[], kind: SwipeCard["kind"] = "hobby") => ({ key: `activity:${id}`, kind, title: id, photo: id, line: "", about: "", facts: [], steps: [], href: "", category: "creative", tags, soon: true }) as SwipeCard;
    const cards = [card("chess", ["chess"]), card("clay", ["pottery"]), card("walk", ["hiking"], "place")];
    const topic = topicsOf(cards[1])[0];
    expect(topic).toBeTruthy();
    expect(bestCard(cards, new Map([[topic, 2]]))).toMatchObject({ card: { title: "clay" }, matches: true });
    expect(bestCard(cards, new Map([[topic, 2]]), { used: [cards[1]] })!.matches).toBe(false);
    // It only says so about what was just above it, not something from long ago.
    expect(bestCard(cards, new Map([[topic, 2]]), { recent: new Set() })!.matches).toBe(false);
    expect(bestCard(cards, new Map(), { twoOnly: true })!.card.title).toBe("walk");
  });
});
