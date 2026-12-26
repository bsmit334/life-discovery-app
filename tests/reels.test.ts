import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { cityToday, setGoing } from "@/lib/going";
import { filterLabels, filtersToString, NO_FILTERS, parseFilters, type ReelFilters, type ReelsTab } from "@/lib/reelFilters";
import { reelsPage } from "@/lib/reels";
import { saveToBoard, signup } from "@/lib/services";
import { followingFeed, setBoardVisibility } from "@/lib/sharing";
import { savePost, setFollow } from "@/lib/social";

type P = { id: string; username: string };
const join = async (name: string) => (await signup({ email: `${name}@test.dev`, name, password: "test-pass-1" })) as unknown as P;
const befriend = async (x: P, y: P) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
const page = (id: string, tab: ReelsTab, f: Partial<ReelFilters> = {}, city: "london" | "toronto" = "london") => reelsPage(id, { tab, filters: { ...NO_FILTERS, ...f }, city });
const post = async (id: string, by: P, extra: { activity?: string; topic?: string } = {}) =>
  (await db()).query("insert into posts (id, user_id, media_kind, media_url, activity_id, topic) values ($1,$2,'image','https://images.unsplash.com/x?w=1',$3,$4)", [id, by.id, extra.activity ?? null, extra.topic ?? null]);
const pick = async (where: string) => (await (await db()).query(`select id, title, category from activities where status = 'published' and ${where} order by id limit 1`))[0];

describe("filter choices", () => {
  it("survive a round trip and drop anything unknown", () => {
    const f = parseFilters("topics=food,style,other,food,toString,nope&kinds=going,x&free=1&near=yes&evil=1");
    expect(f).toEqual({ ...NO_FILTERS, topics: ["food", "style"], kinds: ["going"], free: true });
    expect(parseFilters(filtersToString(f))).toEqual(f);
    expect(parseFilters(undefined)).toEqual(NO_FILTERS);
    expect(filtersToString(parseFilters("kinds=post,going,board"))).toBe(""); // all kinds is no filter
  });
  it("only name what applies on the tab", () => {
    const f = { ...NO_FILTERS, kinds: ["going" as const], following: true, near: true };
    expect(filterLabels(f, "reels", "London")).toEqual(["In London", "People I follow"]);
    expect(filterLabels(f, "friends", "London")).toEqual(["Nights out", "In London"]);
  });
});

describe("Reels filters", () => {
  beforeEach(freshDB);

  it("topics, free, place, follows and Life Board each narrow the feed", async () => {
    const [me, ann] = [await join("mia"), await join("ann")];
    await (await db()).query("update users set review_status = 'ok' where id = $1", [ann.id]);
    const food = await pick("category = 'food' and cost_tier > 0 and lat is not null and id like 'ldn\\_%'");
    const free = await pick("category = 'movement' and cost_tier = 0 and lat is not null and id like 'ldn\\_%'");
    const tor = await pick("lat is not null and id like 'tor\\_%'");
    await post("p_food", ann, { activity: food.id });
    await post("p_free", ann, { activity: free.id });
    await post("p_tor", ann, { activity: tor.id });
    await post("p_style", ann, { topic: "style" });
    const ids = async (f: Partial<ReelFilters>) => (await page(me.id, "reels", f)).items.map((i) => i.key).filter((k) => k.startsWith("p_")).sort();
    expect(await ids({})).toEqual(["p_food", "p_free", "p_style", "p_tor"]);
    expect(await ids({ topics: ["style"] })).toContain("p_style");
    expect(await ids({ topics: ["style"] })).not.toContain("p_free");
    expect(await ids({ topics: ["food"], near: true })).toEqual(["p_food"]);
    expect(await ids({ doable: true })).toEqual(["p_food", "p_free", "p_tor"]);
    expect(await ids({ near: true })).toEqual(["p_food", "p_free"]);
    expect(await ids({ free: true, near: true })).toEqual(["p_free"]);
    expect(await ids({ following: true })).toEqual([]);
    expect(await ids({ board: true })).toEqual([]);
    await setFollow(me.id, ann.username, true);
    expect(await ids({ following: true })).toHaveLength(4);
    await savePost(me.id, "p_food");
    expect(await ids({ board: true, near: true })).toEqual(["p_food"]);
    // The card knows it's on your board, and says what it takes to go.
    const card = (await page(me.id, "reels")).items.find((i) => i.key === "p_food")!;
    expect(card.saved).toBe(true);
    expect(card.idea).toMatchObject({ id: food.id, plan: true });
  });
});

describe("Friends", () => {
  beforeEach(freshDB);

  it("shows friends' posts, nights out and shared picks, never private ones or people who don't follow back", async () => {
    const [me, ann, bo, cy] = [await join("mia"), await join("ann"), await join("bob"), await join("cyd")];
    const place = await pick("category = 'food' and lat is not null and id like 'ldn\\_%'");
    const other = await pick("category = 'movement' and lat is not null and id like 'ldn\\_%'");
    await befriend(me, ann);
    await befriend(me, bo);
    await setFollow(me.id, cy.username, true); // one way
    await post("p_ann", ann, { topic: "making" });
    await post("p_cy", cy, { topic: "making" });
    await setGoing(ann.id, { activityId: other.id, night: cityToday() });
    await saveToBoard(ann.id, place.id, "want_to_try");
    await saveToBoard(bo.id, place.id, "want_to_try");
    let r = await page(me.id, "friends");
    expect(r.friends).toBe(2);
    expect(r.items.map((i) => i.kind).sort()).toEqual(["going", "post"]); // boards are private by default
    await setBoardVisibility(ann.id, "friends");
    await setBoardVisibility(bo.id, "friends");
    r = await page(me.id, "friends");
    const picks = r.items.filter((i) => i.kind === "board");
    expect(picks).toHaveLength(1); // same place, one card, both names
    const c = picks[0] as Extract<(typeof picks)[number], { also: string[] }>;
    expect([c.user.username, ...c.also].sort()).toEqual([ann.username, bo.username].sort());
    expect(c.saved).toBe(false);
    expect(r.items.some((i) => i.key === "p_cy")).toBe(false);
    // Filters work across all three kinds.
    expect((await page(me.id, "friends", { kinds: ["going"] })).items.map((i) => i.kind)).toEqual(["going"]);
    expect((await page(me.id, "friends", { topics: ["food"] })).items.map((i) => i.kind)).toEqual(["board"]);
    expect((await page(me.id, "friends", { topics: ["making"] })).items.map((i) => i.key)).toEqual(["p_ann"]);
    expect((await page(me.id, "friends", { near: true, board: true })).items).toEqual([]);
    // "Only me" plans and blocked people disappear; Following still includes one-way follows.
    await (await db()).query("update night_plans set visibility = 'private'");
    expect((await page(me.id, "friends", { kinds: ["going"] })).items).toEqual([]);
    expect((await followingFeed(me.id)).items.some((i) => i.kind === "post" && i.post.id === "p_cy")).toBe(true);
    await setBlock(me.id, ann.username, true);
    expect((await page(me.id, "friends")).items.some((i) => i.key === "p_ann")).toBe(false);
  });

  it("filters events a friend is going to", async () => {
    const [me, ann] = [await join("mia"), await join("ann")];
    await befriend(me, ann);
    const d = await db();
    await d.query("insert into city_events (id, title, category, tags, starts_on, venue, price_text, source) values ('cev_x','Jazz night','nightlife','[\"music\"]',$1,'The Hall','Free','curated')", [cityToday()]);
    await d.query("insert into city_event_rsvps (event_id, user_id, state, visibility) values ('cev_x',$1,'going','friends')", [ann.id]);
    for (const f of [{}, { topics: ["music" as const] }, { free: true }, { near: true }]) {
      const [c] = (await page(me.id, "friends", f)).items;
      expect(c).toMatchObject({ kind: "going", idea: { title: "Jazz night", href: "/events/cev_x", where: "The Hall", cost: "Free", plan: false } });
    }
    expect((await page(me.id, "friends", { near: true }, "toronto")).items).toEqual([]);
    expect((await page(me.id, "friends", { topics: ["food"] })).items).toEqual([]);
  });
});
