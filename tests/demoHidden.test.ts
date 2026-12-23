import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { listComments } from "@/lib/comments";
import { inbox, unreadMessages } from "@/lib/messages";
import { createPost, getProfile, getPost, listFollows, mapPosts, postsForActivity, profilePosts, reelsFeed, savePost, searchAccounts, setFollow, setLike, suggestedAccounts } from "@/lib/social";
import { searchEverything } from "@/lib/searchAll";
import { listBoard, signup } from "@/lib/services";
import { createUpload, writeLocal } from "@/lib/storage";

// Lively only shows real people and businesses. The sample accounts stay in the database, out of sight.
describe("sample accounts are hidden everywhere", () => {
  let me: Awaited<ReturnType<typeof signup>>, mine: string;
  beforeAll(async () => {
    await freshDB();
    me = await signup({ email: "real@test.dev", name: "Real Person", password: "test-pass-1" });
    const t = await createUpload(me.id, "image/jpeg", 10);
    await writeLocal(t.path, new Uint8Array([1, 2, 3]));
    mine = (await createPost(me.id, { path: t.path, caption: "Mine", rightsConfirmed: true })).id;
  });

  it("keeps them in the database", async () => {
    const [n] = await (await db()).query("select (select count(*)::int from users where is_demo) as users, (select count(*)::int from posts where is_demo) as posts, (select count(*)::int from users where is_demo and left(id, 9) <> 'usr_demo_') as odd");
    expect(n.users).toBe(8);
    expect(n.posts).toBeGreaterThan(20);
    expect(n.odd).toBe(0); // the rule goes by id
  });
  it("leaves them out of feeds, the map, places, suggestions and search", async () => {
    for (const who of [me.id, "guest"]) {
      const posts = [...await reelsFeed(who), ...await mapPosts(who), ...await postsForActivity("act_013", who)];
      expect(posts.filter((p) => p.author.isDemo)).toEqual([]);
      for (const q of ["clay", "maya", "demo", "outdoors"]) expect((await searchAccounts(q, who)).filter((p) => p.isDemo)).toEqual([]);
      const hits = (await searchEverything("stargazing", { id: who, guest: who === "guest" }, "london")).flatMap((g) => g.hits);
      expect(hits.filter((h) => h.href.startsWith("/p/"))).toEqual([]);
    }
    expect((await suggestedAccounts(me.id)).filter((p) => p.isDemo)).toEqual([]);
  });
  it("answers direct links as if they don't exist", async () => {
    for (const who of [me.id, "guest"]) {
      expect(await getProfile("maya.makes", who)).toBeNull();
      expect(await profilePosts("maya.makes", who)).toEqual([]);
      expect(await getPost("pst_demo_13", who)).toBeNull();
    }
    await expect(setFollow(me.id, "maya.makes", true)).rejects.toThrow(/not found/);
    await expect(setLike(me.id, "pst_demo_13", true)).rejects.toThrow(/not found/);
    await expect(savePost(me.id, "pst_demo_13")).rejects.toThrow(/not found/);
    await expect(listFollows("maya.makes", "followers", me.id)).rejects.toThrow(/not found/);
  });
  it("doesn't break anything for someone who followed, liked, saved or heard from one before", async () => {
    const d = await db();
    const demo = "usr_demo_mayamakes";
    await d.query("insert into follows (follower_id, followee_id) values ($1,$2),($2,$1)", [me.id, demo]);
    await d.query("insert into post_likes (user_id, post_id) values ($1,$3),($2,$4)", [me.id, demo, "pst_demo_13", mine]);
    await d.query("insert into board_items (id, user_id, activity_id, post_id, title, state) values ('b_demo', $1, 'act_013', 'pst_demo_13', 'Film photo walk', 'want_to_try')", [me.id]);
    await d.query("insert into post_comments (id, post_id, user_id, text) values ('c_demo', $1, $2, 'Nice')", [mine, demo]);
    await d.query("insert into conversations (id, user_a, user_b) values ('v_demo', $1, $2)", [me.id, demo].sort());
    expect((await getProfile(me.username, me.id))!.stats).toMatchObject({ followers: 0, following: 0 });
    expect(await listFollows(me.username, "followers", me.id)).toEqual([]);
    expect(await listFollows(me.username, "following", me.id)).toEqual([]);
    expect((await getPost(mine, me.id))!.likes).toBe(0);
    expect((await listComments(mine, me.id)).comments).toEqual([]);
    const box = await inbox(me.id);
    expect([box.chats, box.requests, await unreadMessages(me.id)]).toEqual([[], [], 0]);
    // Their own save is theirs: it stays, and still opens the idea.
    expect((await listBoard(me.id)).map((b) => b.activityId)).toEqual(["act_013"]);
    expect(await setFollow(me.id, "maya.makes", false)).toMatchObject({ following: false });
  });
});
