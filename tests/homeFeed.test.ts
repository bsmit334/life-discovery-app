import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import events from "@/lib/data/city-events.json";
import { db } from "@/lib/db";
import { homeMedia } from "@/lib/homeFeed";
import { MAX_POSTS, mixMedia, videosLead, type HomePost } from "@/lib/homeMix";
import { liveVideos, OFFICIAL_VIDEOS } from "@/lib/officialVideos";
import { setBlock } from "@/lib/blocks";
import { signup } from "@/lib/services";

const NOW = Date.parse("2026-12-23T18:00:00Z");
const post = (id: string, o: { by?: string; daysAgo?: number } = {}) =>
  ({ kind: "post", key: id, post: { id, author: { id: o.by ?? "ann" }, createdAt: new Date(NOW - (o.daysAgo ?? 1) * 86400000).toISOString() }, skills: [], saved: false }) as unknown as HomePost;
const film = (id: string, o: Parameters<typeof post>[1] = {}) => { const p = post(id, o); p.post.mediaKind = "video"; return p; };
const watched = (p: HomePost) => ({ ...p, watched: true });
const mix = (posts: HomePost[], from?: string) => mixMedia(posts, { viewerId: "me", now: NOW, from }).map((m) => m.key);

describe("official videos on swipe cards", () => {
  it("each lead to an event that's in our list", () => {
    const ids = new Set(events.map((e) => e.id));
    for (const { yt, to } of OFFICIAL_VIDEOS) {
      expect(yt).toMatch(/^[\w-]{11}$/);
      if ("event" in to) expect(ids, yt).toContain(to.event);
      else expect(events.some((e) => e.title.startsWith(to.nextEvent)), yt).toBe(true);
    }
    expect(new Set(OFFICIAL_VIDEOS.map((v) => v.yt)).size).toBe(OFFICIAL_VIDEOS.length);
  });
  it("drop off once it's over, and go with the next game", () => {
    const live = liveVideos([{ id: "g2", title: "London Knights vs. B", date: "2027-01-09" }, { id: "g1", title: "London Knights vs. A", date: "2027-01-02" }, { id: "cev_b4a4f8307b", title: "Harlem Globetrotters", date: "2027-01-27" }]);
    expect(live.map((v) => v.eventId).sort()).toEqual(["cev_b4a4f8307b", "g1"]);
    expect(liveVideos([])).toEqual([]);
  });
});

describe("the order of videos and photos", () => {
  it("opens with somebody else's video, a new one first", () => {
    expect(mix([post("photo"), film("v")])).toEqual(["v", "photo"]);
    expect(mix([film("old", { daysAgo: 30 }), film("new")])[0]).toBe("new");
    expect(mix([post("photo"), film("old", { daysAgo: 30 })])[0]).toBe("old");
    expect(mix([film("mine", { by: "me" }), post("photo")])).toEqual(["photo", "mine"]);
  });
  it("opens with a new photo rather than a video they've watched", () => {
    expect(mix([watched(film("v")), post("photo")])[0]).toBe("photo");
    expect(mix([watched(film("v")), watched(post("photo"))])[0]).toBe("v");
  });
  it("opens with your own only when nobody else has posted, and copes with nothing", () => {
    expect(mix([post("mine", { by: "me" })])).toEqual(["mine"]);
    expect(mix([])).toEqual([]);
  });
  it("opens with something else after a refresh, when there is anything else", () => {
    expect(mix([film("v1"), film("v2")], "v1")[0]).toBe("v2");
    expect(mix([film("v1"), post("photo")], "v1")[0]).toBe("photo");
    expect(mix([film("v1")], "v1")).toEqual(["v1"]);
  });
  it("starts with so many posts, and the rest come later", () => {
    expect(mix(Array.from({ length: 40 }, (_, i) => post(`p${i}`)))).toHaveLength(MAX_POSTS);
  });
  it("has two videos for every photo, watched ones last, and loses none", () => {
    const p = (id: string) => ({ id, mediaKind: id[0] === "v" ? "video" : "image" });
    const order = videosLead(["p1", "p2", "v1", "v2", "v3", "v4"].map(p), new Set(["v1"])).map((x) => x.id);
    expect(order).toEqual(["v2", "v3", "p1", "v4", "p2", "v1"]);
  });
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
    const posts = async () => (await homeMedia(me.id)).map((m) => m.key);
    expect(await posts()).toEqual(["p_ann"]);
    await add("p_film", ann.id, 5);
    await d.query("update posts set media_kind = 'video' where id = 'p_film'");
    expect(await posts()).toEqual(["p_film", "p_ann"]);
  });
});
