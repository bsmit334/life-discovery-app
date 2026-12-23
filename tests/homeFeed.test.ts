import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import events from "@/lib/data/city-events.json";
import { db } from "@/lib/db";
import { homeMedia } from "@/lib/homeFeed";
import { MAX_OFFICIAL, MAX_POSTS, MEDIA_SLOTS, mixMedia, type HomePost } from "@/lib/homeMix";
import { liveVideos, OFFICIAL_VIDEOS, type VideoCard } from "@/lib/officialVideos";
import { setBlock } from "@/lib/blocks";
import { signup } from "@/lib/services";
import { GAMES, MOVIES } from "@/lib/watch";

const NOW = Date.parse("2026-12-23T18:00:00Z");
const post = (id: string, o: { by?: string; daysAgo?: number } = {}) =>
  ({ kind: "post", key: id, post: { id, author: { id: o.by ?? "ann" }, createdAt: new Date(NOW - (o.daysAgo ?? 1) * 86400000).toISOString() }, skills: [], saved: false }) as unknown as HomePost;
const video = (yt: string, first = false): VideoCard => ({ yt, by: "x", what: "x", tall: first, first, title: yt, date: "2027-01-01", facts: "", href: "/", go: "", about: { kind: "event", id: "x" } });
const vids = [video("a", true), video("b", true), ...Array.from({ length: 10 }, (_, i) => video(`v${i}`))];
const mix = (posts: HomePost[], v = vids, today = "2026-12-23") => mixMedia(posts, v, { viewerId: "me", today, now: NOW });

describe("official videos", () => {
  it("each lead to something that's in our lists", () => {
    const ids = new Set(events.map((e) => e.id));
    for (const { yt, to } of OFFICIAL_VIDEOS) {
      expect(yt).toMatch(/^[\w-]{11}$/);
      if ("event" in to) expect(ids, yt).toContain(to.event);
      if ("movie" in to) expect(MOVIES.map((m) => m.id), yt).toContain(to.movie);
      if ("nextEvent" in to) expect(events.some((e) => e.title.startsWith(to.nextEvent)), yt).toBe(true);
      if ("nextGame" in to) expect(GAMES.some((g) => g.title.startsWith(to.nextGame)), yt).toBe(true);
    }
    expect(new Set(OFFICIAL_VIDEOS.map((v) => v.yt)).size).toBe(OFFICIAL_VIDEOS.length);
  });
  it("drop off once it's over, and movies wait until they're close", () => {
    const now = { today: "2026-12-23", movies: MOVIES, games: GAMES, events: [{ id: "cev_b4a4f8307b", title: "Harlem Globetrotters", date: "2027-01-27", venue: "Canada Life Place", time: "" }] };
    const live = liveVideos(now);
    expect(live.map((v) => v.title)).toContain("Harlem Globetrotters");
    expect(live.map((v) => v.title)).not.toContain("Remain"); // February
    expect(live.find((v) => v.title.startsWith("Canada vs"))?.date).toBe("2026-12-26"); // the next game, not just any
    const kinds = live.map((v) => v.about.kind); // never two trailers in a row while there's something else
    expect(kinds.slice(0, 4).filter((k) => k === "movie")).toHaveLength(2);
    expect(liveVideos({ ...now, events: [], games: [], movies: [] })).toEqual([]);
  });
});

describe("the order of videos and photos", () => {
  it("opens with a video when nobody has posted, and changes it from day to day", () => {
    const m = mix([]);
    expect(m).toHaveLength(MAX_OFFICIAL);
    expect(m[0].kind === "official" && m[0].video.first).toBe(true);
    const firsts = new Set(Array.from({ length: 12 }, (_, i) => mix([], vids, `2027-01-${String(i + 10)}`)[0].key));
    expect(firsts.size).toBe(2);
    expect(new Set(m.map((x) => x.key)).size).toBe(m.length);
  });
  it("opens with a member's post before any official video, a fresh one first, never your own", () => {
    expect(mix([post("p1")])[0].key).toBe("p1");
    expect(mix([post("mine", { by: "me" }), post("p2")])[0].key).toBe("p2");
    expect(mix([post("old", { daysAgo: 30 }), post("new")])[0].key).toBe("new");
    expect(mix([post("old", { daysAgo: 30 })])[0].key).toBe("old");
    expect(mix([post("mine", { by: "me" })])[0].kind).toBe("official");
    expect(mix([post("mine", { by: "me" })]).map((x) => x.key)).toContain("mine");
  });
  it("has two official videos at most, and none once there are plenty of posts", () => {
    for (const [n, official] of [[0, 2], [1, 2], [6, 2], [7, 1], [8, 0]]) {
      const m = mix(Array.from({ length: n }, (_, i) => post(`p${i}`)));
      expect(m.filter((x) => x.kind === "official")).toHaveLength(official);
      expect(m.filter((x) => x.kind === "post")).toHaveLength(n);
    }
    expect([MAX_OFFICIAL, MEDIA_SLOTS]).toEqual([2, 8]);
    const full = mix(Array.from({ length: 40 }, (_, i) => post(`p${i}`)));
    expect(full).toHaveLength(MAX_POSTS); // it ends
    expect(full.every((x) => x.kind === "post")).toBe(true);
  });
  it("opens with something else after a refresh, when there is anything else", () => {
    const again = (posts: HomePost[], from: string) => mixMedia(posts, vids, { viewerId: "me", today: "2026-12-23", now: NOW, from })[0].key;
    expect(again([post("p1"), post("p2")], "p1")).toBe("p2");
    expect(again([post("p1"), post("old", { daysAgo: 30 })], "p1")).toBe("old");
    expect(again([post("p1")], "p1")).toBe("p1");
    const v = mix([])[0].key;
    expect(again([], v)).not.toBe(v);
  });
  it("copes with nothing at all", () => expect(mix([], [])).toEqual([]));
});

describe("whose posts reach Home", () => {
  beforeEach(freshDB);
  it("real, checked members only: no demo posts, no unchecked or blocked accounts", async () => {
    const join = async (name: string) => (await signup({ email: `${name}@test.dev`, name, password: "test-pass-1" })) as unknown as { id: string; username: string };
    const [me, ann, newbie, bob] = [await join("mia"), await join("ann"), await join("newbie"), await join("bob")];
    const d = await db();
    await d.query("update users set review_status = 'ok' where id = any($1)", [[ann.id, bob.id]]);
    const add = (id: string, by: string, age = 1, status = "published") => d.query("insert into posts (id, user_id, media_kind, media_url, status, created_at) values ($1,$2,'image','https://images.unsplash.com/x?w=1',$3, now() - make_interval(days => $4))", [id, by, status, age]);
    await add("p_ann", ann.id); await add("p_old", ann.id, 90); await add("p_hidden", ann.id, 1, "hidden");
    await add("p_new", newbie.id); await add("p_bob", bob.id);
    await setBlock(me.id, bob.username, true);
    const posts = async (city: "london" | "toronto") => (await homeMedia(me.id, city)).flatMap((m) => (m.kind === "post" ? [m.key] : []));
    expect(await posts("london")).toEqual(["p_ann"]);
    expect(await posts("toronto")).toEqual(["p_ann"]);
  });
});
