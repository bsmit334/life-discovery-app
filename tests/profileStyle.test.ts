import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { exportMyData, signup } from "@/lib/services";
import { adminClearProfilePicture, arrangeGrid, createPost, deletePost, getPost, getProfile, pinPost, profilePosts, setFollow, updatePost, updateProfile } from "@/lib/social";
import { createUpload, objectExists, writeLocal } from "@/lib/storage";
import { createStory, deleteStory, saveStorySettings, storyRings } from "@/lib/stories";
import { deleteHighlight, highlightChoices, highlightsFor, saveHighlight } from "@/lib/highlights";

async function upload(userId: string, type = "image/jpeg") {
  const t = await createUpload(userId, type, 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}
const two = async () => [
  await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" }),
  await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" }),
];
async function posts(userId: string, n: number) {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const p = await createPost(userId, { path: await upload(userId), caption: `post ${i}`, rightsConfirmed: true });
    await (await db()).query("update posts set created_at = $2 where id = $1", [p.id, new Date(Date.now() - (n - i) * 1000).toISOString()]);
    ids.push(p.id);
  }
  return ids; // oldest first
}
const grid = async (viewer: string) => (await profilePosts("alice", viewer)).map((p) => p.id);

describe("banner, pronouns and category", () => {
  beforeEach(freshDB);

  it("takes a ready-made banner or your own photo, and cleans up the old photo", async () => {
    const [a, b] = await two();
    await updateProfile(a.id, { banner: { preset: "forest" }, pronouns: "she/her <b>", category: "Fitness" });
    expect((await getProfile("alice", b.id))!.profile).toMatchObject({ banner: { preset: "forest" }, pronouns: "she/her b", category: "Fitness" });
    const mine = await upload(a.id);
    const saved = await updateProfile(a.id, { banner: { path: mine } });
    expect(saved.banner).toEqual({ url: expect.stringContaining(mine) });
    expect(saved.pronouns).toBe("she/her b"); // changing one thing leaves the rest
    await updateProfile(a.id, { banner: null });
    expect(await objectExists(mine)).toBe(false);
    expect((await getProfile("alice", b.id))!.profile.banner).toBeUndefined();
  });

  it("refuses other people's files, videos and made-up values", async () => {
    const [a, b] = await two();
    await expect(updateProfile(a.id, { banner: { path: await upload(b.id) } })).rejects.toThrow(/Pick a photo/);
    await expect(updateProfile(a.id, { banner: { path: await upload(a.id, "video/mp4") } })).rejects.toThrow(/Pick a photo/);
    await expect(updateProfile(a.id, { banner: { preset: "url(evil)" } })).rejects.toThrow(/Pick a photo/);
    expect((await updateProfile(a.id, { category: "King of London" })).category).toBeUndefined();
  });

  it("only a curator can take a banner down", async () => {
    const [a, b] = await two();
    await updateProfile(a.id, { banner: { preset: "ink" } });
    await expect(adminClearProfilePicture(b.id, "alice", "banner")).rejects.toThrow(/Admins/);
    const [admin] = await (await db()).query("select id from users where role = 'admin'");
    await adminClearProfilePicture(admin.id, "alice", "banner");
    expect((await getProfile("alice", b.id))!.profile.banner).toBeUndefined();
  });
});

describe("words on profiles", () => {
  beforeEach(freshDB);

  it("refuses abuse in names, usernames, bios, pronouns and highlight names, and keeps the old words", async () => {
    const [a] = await two();
    const [p0] = await posts(a.id, 1);
    await updateProfile(a.id, { bio: "Climber" });
    await expect(updateProfile(a.id, { bio: "i will r4pe you" })).rejects.toThrow(/can't post that/);
    expect((await (await db()).query("select place from moderation_strikes")).map((r) => r.place)).toEqual(["profile"]);
    await expect(updateProfile(a.id, { username: "ugly_bitch" })).rejects.toThrow(/reword your username/);
    await expect(updateProfile(a.id, { name: "Hitler Fan" })).rejects.toThrow(/reword your name/);
    await expect(updateProfile(a.id, { pronouns: "whore" })).rejects.toThrow(/reword your pronouns/);
    await expect(saveHighlight(a.id, null, { title: "rape jokes", items: [`post:${p0}`] })).rejects.toThrow(/reword your highlight name/);
    expect((await getProfile("alice", a.id))!.profile).toMatchObject({ bio: "Climber", name: "Alice" });
    await expect(signup({ email: "c@test.dev", name: "Kill yourself", password: "test-pass-1" })).rejects.toThrow(/can't post that/);
  });

  it("lets ordinary profiles through: contact details, survivors, real surnames, and unchanged older words", async () => {
    const [a] = await two();
    for (const bio of ["Bookings: 519-555-0123, hello@cafe.ca, www.cafe.ca", "Assault survivor. Climber.", "Coffee, tattoos and killer playlists"]) {
      expect((await updateProfile(a.id, { bio })).bio).toBe(bio);
    }
    expect((await updateProfile(a.id, { name: "Dick Van Dyke" })).name).toBe("Dick Van Dyke");
    await (await db()).query("update users set bio = 'fuck you' where id = $1", [a.id]);
    expect((await updateProfile(a.id, { bio: "fuck you", pronouns: "they/them" })).pronouns).toBe("they/them");
  });
});

describe("pinned posts and your own order", () => {
  beforeEach(freshDB);

  it("keeps pins first, new posts next, then the order you chose", async () => {
    const [a, b] = await two();
    const [p0, p1, p2] = await posts(a.id, 3);
    expect(await grid(b.id)).toEqual([p2, p1, p0]);
    await arrangeGrid(a.id, { order: [p1, p0, p2], pins: [p0] });
    expect(await grid(b.id)).toEqual([p0, p1, p2]);
    const [fresh] = await posts(a.id, 1);
    expect(await grid(b.id)).toEqual([p0, fresh, p1, p2]);
    expect((await getPost(p0, a.id))!.pinned).toBe(true);
    await arrangeGrid(a.id, { order: [], pins: [] });
    expect(await grid(b.id)).toEqual([fresh, p2, p1, p0]);
  });

  it("allows three pins, and archived or deleted ones give their place back", async () => {
    const [a, b] = await two();
    const ids = await posts(a.id, 5);
    for (const id of ids.slice(0, 3)) await pinPost(a.id, id, true);
    await expect(pinPost(a.id, ids[3], true)).rejects.toThrow(/up to 3/);
    await expect(pinPost(b.id, ids[3], true)).rejects.toThrow(/not found/);
    await updatePost(a.id, ids[0], { archived: true });
    await deletePost(a.id, ids[1]);
    await pinPost(a.id, ids[3], true);
    await pinPost(a.id, ids[4], true);
    expect(await grid(b.id)).toEqual([ids[4], ids[3], ids[2]]);
  });

  it("ignores other people's posts in an arrangement", async () => {
    const [a, b] = await two();
    const [theirs] = await posts(b.id, 1);
    expect(await arrangeGrid(a.id, { order: [theirs], pins: [theirs] })).toEqual({ order: [], pins: [] });
  });
});

describe("highlights", () => {
  beforeEach(freshDB);

  it("holds posts and stories, and keeps a story's file after it expires", async () => {
    const [a, b] = await two();
    const [p0] = await posts(a.id, 1);
    await saveStorySettings(a.id, { archive: false }); // otherwise the archive would keep it too
    const path = await upload(a.id);
    const s = await createStory(a.id, { path, caption: "market" });
    const { id } = await saveHighlight(a.id, null, { title: "  Coffee   spots ", items: [`post:${p0}`, `story:${s.id}`], cover: `story:${s.id}` });
    await (await db()).query("update stories set expires_at = now() - interval '2 days'");
    await storyRings(a.id);
    await createStory(a.id, { path: await upload(a.id) }); // cleans up expired ones
    const [h] = await highlightsFor(a.id, b.id);
    expect(h).toMatchObject({ title: "Coffee spots", cover: { url: s.mediaUrl } });
    expect(h.items.map((i) => i.key)).toEqual([`post:${p0}`, `story:${s.id}`]);
    expect(JSON.stringify(h)).not.toContain('"path"');
    expect(await objectExists(path)).toBe(true);
    // Renaming keeps the old story; taking it out removes its file.
    await saveHighlight(a.id, id, { title: "Coffee" });
    expect((await highlightsFor(a.id, b.id))[0].items).toHaveLength(2);
    await saveHighlight(a.id, id, { items: [`post:${p0}`] });
    expect(await objectExists(path)).toBe(false);
    expect((await exportMyData(a.id)).highlights).toHaveLength(1);
  });

  it("shows friends-only stories to friends only, and drops archived or hidden posts", async () => {
    const [a, b] = await two();
    const s = await createStory(a.id, { path: await upload(a.id), audience: "friends" });
    const [p0] = await posts(a.id, 1);
    await saveHighlight(a.id, null, { title: "Close", items: [`story:${s.id}`], cover: `story:${s.id}` });
    await saveHighlight(a.id, null, { title: "Mixed", items: [`story:${s.id}`, `post:${p0}`], cover: `story:${s.id}` });
    const seen = await highlightsFor(a.id, b.id);
    expect(seen.map((h) => h.title)).toEqual(["Mixed"]);
    expect(JSON.stringify(seen)).not.toContain(s.mediaUrl);
    await setFollow(a.id, "bob", true);
    await setFollow(b.id, "alice", true);
    expect(await highlightsFor(a.id, b.id)).toHaveLength(2);
    await (await db()).query("update posts set status = 'hidden' where id = $1", [p0]);
    expect((await highlightsFor(a.id, b.id)).find((h) => h.title === "Mixed")!.items).toHaveLength(1);
  });

  it("is yours alone to change, and deleting a story takes it out", async () => {
    const [a, b] = await two();
    const [theirs] = await posts(b.id, 1);
    await expect(saveHighlight(a.id, null, { title: "x", items: [`post:${theirs}`] })).rejects.toThrow(/at least one/);
    const s = await createStory(a.id, { path: await upload(a.id) });
    const { id } = await saveHighlight(a.id, null, { title: "x", items: [`story:${s.id}`] });
    await expect(saveHighlight(b.id, id, { title: "y" })).rejects.toThrow(/not found/);
    await expect(deleteHighlight(b.id, id)).rejects.toThrow(/not found/);
    expect((await highlightChoices(a.id)).map((c) => c.key)).toEqual([`story:${s.id}`]);
    await deleteStory(a.id, s.id);
    expect(await highlightsFor(a.id, a.id)).toEqual([]);
  });

  it("works before the database update has run", async () => {
    const [a, b] = await two();
    const [p0] = await posts(a.id, 1);
    const d = await db();
    await d.query("drop table highlights");
    await d.query("alter table users drop column profile_style");
    expect(await highlightsFor(a.id, b.id)).toEqual([]);
    expect(await grid(b.id)).toEqual([p0]);
    expect((await updateProfile(a.id, { bio: "hello", pronouns: "", category: "" })).bio).toBe("hello");
    await expect(updateProfile(a.id, { banner: { preset: "ink" } })).rejects.toThrow(/switched on/);
    const s = await createStory(a.id, { path: await upload(a.id) });
    await expect(saveHighlight(a.id, null, { title: "x", items: [`story:${s.id}`] })).rejects.toThrow(/switched on/);
    await deleteStory(a.id, s.id);
  });
});
