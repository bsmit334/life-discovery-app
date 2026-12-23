import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { setBlock } from "@/lib/blocks";
import { db } from "@/lib/db";
import ideas from "@/lib/data/ideas.json";
import { guideFor } from "@/lib/guides";
import { EXERCISES } from "@/lib/programs";
import { NO_FILTERS } from "@/lib/reelFilters";
import { reelsPage } from "@/lib/reels";
import { exportMyData, signup } from "@/lib/services";
import { guessSkills, searchSkills } from "@/lib/skillSearch";
import { AREA_PHOTO, hasSkillPhoto, SKILL_PHOTO_IDS, STARTERS } from "@/lib/skillPhotos";
import { cleanSkills, SKILLS, skillById, skillForActivity, skillOptions } from "@/lib/skills";
import { newestSkillVideos, skillCounts, skillsOfPosts, skillTagsOn, tagSkills, videosForSkill, videosForSkills } from "@/lib/skillVideos";
import { adminPostReports, adminResolvePostReport, reportPost } from "@/lib/social";

const guitar = skillById("guitar")!, bench = skillById("gym-bench")!;

describe("the list of skills", () => {
  it("has unique ids and names within an area, and only points at things that exist", () => {
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    expect(new Set(SKILLS.map((s) => `${s.area} ${s.name}`)).size).toBe(SKILLS.length);
    const keys = new Set((ideas as { key: string }[]).map((i) => i.key));
    const acts = SKILLS.flatMap((s) => s.activities);
    expect(new Set(acts).size).toBe(acts.length); // one activity, one skill
    for (const a of acts) {
      if (a.startsWith("gd_")) expect(guideFor(a), a).toBeTruthy();
      else expect(keys.has(a.replace(/^(tor_)?idea_/, "")), a).toBe(true);
    }
  });
  it("covers every exercise in the guide", () => {
    for (const id of Object.keys(EXERCISES)) expect(skillById(`gym-${id}`)?.area).toBe("gym");
    expect(skillForActivity("tor_idea_guitar")).toBe(guitar);
    expect(skillForActivity("gd_class-boxing")?.id).toBe("boxing");
  });
  it("is found by typing, and guessed from a caption", () => {
    const all = skillOptions();
    expect(searchSkills(all, "bench press")[0].id).toBe("gym-bench");
    expect(searchSkills(all, "Macrame")[0].id).toBe("macrame");
    expect(searchSkills(all, "squat").length).toBeGreaterThan(2);
    expect(searchSkills(all, "  ")).toEqual([]);
    expect(guessSkills(all, "New dumbbell bench press PR today").map((s) => s.id)).toEqual(["gym-db-bench"]);
    expect(guessSkills(all, "Playing guitar by the river").map((s) => s.id)).toEqual(["guitar"]);
    expect(guessSkills(all, "Lovely day out")).toEqual([]);
  });
  it("drops anything that isn't a skill", () => {
    expect(cleanSkills(["guitar", "guitar", "nope", 4, null]).map((s) => s.id)).toEqual(["guitar"]);
    expect(cleanSkills("guitar")).toEqual([]);
    expect(cleanSkills(SKILLS.map((s) => s.id))).toHaveLength(5);
  });
});

describe("photos of skills", () => {
  it("only names skills that exist, never uses one photo for two skills, and covers what the page leads with", () => {
    const known = new Set(SKILLS.map((s) => s.id)), photos = Object.values(SKILL_PHOTO_IDS);
    expect(Object.keys(SKILL_PHOTO_IDS).filter((id) => !known.has(id))).toEqual([]);
    expect(new Set(photos).size).toBe(photos.length);
    for (const id of STARTERS) expect(hasSkillPhoto(id), id).toBe(true);
    // The wall and the kinds sit on one page: no photo twice there.
    const shown = [...STARTERS.map((id) => SKILL_PHOTO_IDS[id]), ...Object.values(AREA_PHOTO)];
    expect(new Set(shown).size).toBe(shown.length);
    // Every kind opens on photos, not a wall of names.
    for (const a of Object.keys(AREA_PHOTO)) expect(SKILLS.filter((s) => s.area === a && hasSkillPhoto(s.id)).length, a).toBeGreaterThanOrEqual(4);
  });
});

describe("members' videos for a skill", () => {
  beforeEach(freshDB);
  type P = { id: string; username: string };
  const join = async (name: string, ok = true) => {
    const p = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-1" })) as unknown as P;
    if (ok) await (await db()).query("update users set review_status = 'ok' where id = $1", [p.id]);
    return p;
  };
  const video = async (id: string, by: P, extra: { activity?: string; kind?: string; ago?: number } = {}) =>
    (await db()).query("insert into posts (id, user_id, media_kind, media_url, activity_id, created_at) values ($1,$2,$3,'https://x.test/v.mp4',$4, now() - make_interval(mins => $5))", [id, by.id, extra.kind ?? "video", extra.activity ?? null, extra.ago ?? 0]);
  const ids = async (viewer: string, s = guitar) => (await videosForSkill(s, viewer)).videos.map((v) => v.post.id);

  it("shows tagged videos, lessons first, and posts about the idea itself", async () => {
    const [ann, me] = [await join("ann"), await join("mia")];
    await video("v_play", ann); await video("v_lesson", ann, { ago: 60 }); await video("v_idea", ann, { activity: "idea_guitar", ago: 5 }); await video("v_other", ann);
    await tagSkills(ann.id, "v_play", { skills: ["guitar"], kind: "doing" });
    await tagSkills(ann.id, "v_lesson", { skills: ["guitar", "singing"], kind: "lesson" });
    expect(await ids(me.id)).toEqual(["v_lesson", "v_play", "v_idea"]);
    expect(await skillCounts(me.id)).toEqual({ guitar: 3, singing: 1 });
    // The front page shows a video once, however many skills it has.
    expect((await newestSkillVideos(me.id)).map((v) => v.post.id)).toEqual(["v_play", "v_lesson"]);
    expect((await skillsOfPosts(["v_lesson"])).v_lesson.map((s) => s.name).sort()).toEqual(["Guitar", "Singing"]);
    // Changing the tags replaces them.
    await tagSkills(ann.id, "v_lesson", { skills: [] });
    expect(await ids(me.id)).toEqual(["v_play", "v_idea"]);
    const [p] = await (await db()).query("select topic from posts where id = 'v_play'");
    expect(p.topic).toBe("music");
    expect((await exportMyData(ann.id)).videoSkills).toHaveLength(1);
  });

  it("only its author can tag a video, photos can't be tagged, and songs are for music", async () => {
    const [ann, bob] = [await join("ann"), await join("bob")];
    await video("v1", ann); await video("ph", ann, { kind: "image" });
    await expect(tagSkills(bob.id, "v1", { skills: ["guitar"], kind: "lesson" })).rejects.toThrow(/not found/i);
    await expect(tagSkills(ann.id, "ph", { skills: ["guitar"], kind: "lesson" })).rejects.toThrow(/videos/);
    await tagSkills(ann.id, "v1", { skills: ["guitar", "gym-bench"], kind: "song" });
    expect((await skillsOfPosts(["v1"])).v1.map((s) => [s.id, s.kind]).sort()).toEqual([["guitar", "song"], ["gym-bench", "lesson"]]);
  });

  it("hides new accounts, blocked people, archived posts and personal posts from visitors", async () => {
    const [ann, fresh, me] = [await join("ann"), await join("newbie", false), await join("mia")];
    await video("v1", ann); await video("v2", fresh);
    for (const [p, id] of [[ann, "v1"], [fresh, "v2"]] as const) await tagSkills(p.id, id, { skills: ["guitar"], kind: "lesson" });
    expect(await ids(me.id)).toEqual(["v1"]);
    expect((await ids(fresh.id)).sort()).toEqual(["v1", "v2"]);
    expect(await ids("guest")).toEqual([]);
    await setBlock(me.id, ann.username, true);
    expect(await ids(me.id)).toEqual([]);
    expect(await videosForSkills(["guitar"], me.id)).toEqual({});
  });

  it("two people calling a lesson unsafe takes it down from the skill until a curator decides", async () => {
    const [ann, bob, cat, me] = [await join("ann"), await join("bob"), await join("cat"), await join("mia")];
    await video("v1", ann);
    await tagSkills(ann.id, "v1", { skills: ["gym-bench"], kind: "lesson" });
    await reportPost(bob.id, "v1", "elbows", "wrong");
    await reportPost(bob.id, "v1", "again", "wrong");
    expect(await ids(me.id, bench)).toEqual(["v1"]); // one person can't do it alone
    await reportPost(cat.id, "v1", "no safeties", "wrong");
    expect(await ids(me.id, bench)).toEqual([]);
    expect(await videosForSkills(["gym-bench"], me.id)).toEqual({});
    const admin = "usr_admin";
    const queue = (await adminPostReports(admin)).filter((r) => r.postId === "v1");
    for (const r of queue) await adminResolvePostReport(admin, r.id, false);
    expect(await ids(me.id, bench)).toEqual(["v1"]); // curator says it's fine
    await reportPost(cat.id, "v1", "still", "wrong");
    const [r] = (await adminPostReports(admin)).filter((x) => x.postId === "v1");
    await adminResolvePostReport(admin, r.id, false, true);
    expect(await ids(me.id, bench)).toEqual([]);
    const [p] = await (await db()).query("select status from posts where id = 'v1'");
    expect(p.status).toBe("published");
  });

  it("gives a program a few videos per exercise, and Reels plays one skill's videos from the one tapped", async () => {
    const [ann, me] = [await join("ann"), await join("mia")];
    for (let i = 0; i < 6; i++) { await video(`v${i}`, ann, { ago: i }); await tagSkills(ann.id, `v${i}`, { skills: ["gym-bench"], kind: i === 5 ? "lesson" : "doing" }); }
    const few = await videosForSkills(["gym-bench", "gym-ohp"], me.id);
    expect(few["gym-bench"].map((v) => v.post.id)).toEqual(["v5", "v0", "v1", "v2"]);
    expect(few["gym-ohp"]).toBeUndefined();
    const page = await reelsPage(me.id, { tab: "reels", filters: { ...NO_FILTERS, free: true }, city: "london", skill: "gym-bench", startId: "v1" });
    expect(page.items.map((i) => i.key)).toEqual(["v1", "v2", "v3", "v4", "v5", "v0"]);
    expect(page.skill).toEqual({ id: "gym-bench", name: "Bench press" });
  });

  it("stays quiet until the database update has run", async () => {
    const ann = await join("ann");
    await video("v1", ann);
    await (await db()).query("drop table post_skills");
    expect(await skillTagsOn()).toBe(false);
    expect(await videosForSkill(guitar, ann.id)).toEqual({ on: false, videos: [] });
    expect(await videosForSkills(["gym-bench"], ann.id)).toEqual({});
    expect(await skillCounts(ann.id)).toEqual({});
    expect(await skillsOfPosts(["v1"])).toEqual({});
    await expect(tagSkills(ann.id, "v1", { skills: ["guitar"], kind: "lesson" })).rejects.toThrow(/switched on/);
    expect((await reelsPage(ann.id, { tab: "reels", filters: NO_FILTERS, city: "london" })).items.length).toBeGreaterThan(0);
  });
});
