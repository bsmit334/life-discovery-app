import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { listNotifications } from "@/lib/notifications";
import { isFindable, searchAccounts, searchPeople, setFindable, suggestPeople } from "@/lib/people";
import { createPlan, respondToPlan } from "@/lib/friends";
import { createGroup } from "@/lib/groupChats";
import { signup } from "@/lib/services";
import { getProfile, setFollow, updateProfile } from "@/lib/social";

const join = (name: string) => signup({ email: `${name.toLowerCase().replace(/\W/g, "")}@test.dev`, name, password: "test-pass-1" });
const names = (l: { name: string }[]) => l.map((p) => p.name);

describe("finding friends", () => {
  beforeEach(freshDB);

  it("finds people by part of their name or username, in any order, and says where you stand", async () => {
    const [me, sam, bo] = [await join("Mia"), await join("Samantha Lee"), await join("Bo Samson")];
    expect(names(await searchPeople("lee sam", me.id))).toEqual(["Samantha Lee"]);
    expect(names(await searchPeople(`@${sam.username}`, me.id))).toEqual(["Samantha Lee"]);
    await setFollow(bo.id, me.username, true);
    // Someone who follows you comes first.
    const r = await searchPeople("sam", me.id);
    expect(r.map((p) => [p.name, p.relation])).toEqual([["Bo Samson", "follows_you"], ["Samantha Lee", "none"]]);
    await setFollow(me.id, bo.username, true);
    expect((await searchPeople("bo", me.id))[0].relation).toBe("friends");
    expect(await searchPeople("mia", me.id)).toEqual([]);
    expect(await searchPeople("%", me.id)).toEqual([]);
    expect(await searchPeople("  ", me.id)).toEqual([]);
  });

  it("never matches email or a person's bio, and leaves out businesses and demo accounts", async () => {
    const [me, zed, shop] = [await join("Mia"), await join("Zed"), await join("Corner Shop")];
    await updateProfile(zed.id, { bio: "Western student who climbs" });
    await updateProfile(shop.id, { accountType: "business", bio: "Records and climbs" });
    expect(await searchPeople("test.dev", me.id)).toEqual([]);
    expect(await searchPeople("western", me.id)).toEqual([]);
    expect(await searchPeople("corner", me.id)).toEqual([]);
    expect(await searchPeople("forestcityclay", me.id)).toEqual([]);
    expect(names(await searchAccounts("records", me.id))).toEqual(["Corner Shop"]);
    // Nothing private rides along.
    expect(Object.keys((await searchPeople("zed", me.id))[0])).not.toContain("email");
  });

  it("respects blocks both ways, suspensions, and signed-out visitors", async () => {
    const [me, ann, ben, cat] = [await join("Mia"), await join("Pal Ann"), await join("Pal Ben"), await join("Pal Cat")];
    expect(await searchPeople("pal", me.id)).toHaveLength(3);
    await setBlock(ann.id, me.username, true);
    await setBlock(me.id, ben.username, true);
    await (await db()).query("update users set suspended_at = now() where id = $1", [cat.id]);
    expect(await searchPeople("pal", me.id)).toEqual([]);
    expect(await searchAccounts("mia", "guest")).toEqual([]);
    await updateProfile((await join("Clay Shed")).id, { accountType: "business" });
    expect((await searchAccounts("clay", "guest")).map((p) => p.name)).toEqual(["Clay Shed"]);
  });

  it("lets someone stay out of search, except for people they follow", async () => {
    const [me, shy, hub] = [await join("Mia"), await join("Shy Kim"), await join("Hub")];
    for (const [a, b] of [[me, hub], [hub, me], [shy, hub], [hub, shy]]) await setFollow(a.id, b.username, true);
    expect(names((await suggestPeople(me.id)).mayKnow)).toEqual(["Shy Kim"]);
    await updateProfile(shy.id, { pronouns: "they/them" });
    await setFindable(shy.id, false);
    expect(await isFindable(shy.id)).toBe(false);
    expect(await searchPeople("shy", me.id)).toEqual([]);
    expect(await searchAccounts("shy", me.id)).toEqual([]);
    expect((await suggestPeople(me.id)).mayKnow).toEqual([]);
    expect(names(await searchPeople("shy", hub.id))).toEqual(["Shy Kim"]);
    // Editing a profile keeps the choice, and turning it back on keeps the profile.
    await updateProfile(shy.id, { pronouns: "she/her" });
    expect(await isFindable(shy.id)).toBe(false);
    await setFindable(shy.id, true);
    expect((await getProfile(shy.username, me.id))?.profile.pronouns).toBe("she/her");
    expect(await searchPeople("shy", me.id)).toHaveLength(1);
  });

  it("suggests only people with a real link to you", async () => {
    const [me, fan, hub, far, guest] = [await join("Mia"), await join("Fan"), await join("Hub"), await join("Far"), await join("Invited")];
    await join("Stranger");
    await setFollow(fan.id, me.username, true);
    for (const [a, b] of [[me, hub], [hub, me], [far, hub], [hub, far]]) await setFollow(a.id, b.username, true);
    await (await db()).query("update users set invited_by = $2 where id = $1", [guest.id, me.id]);
    const s = await suggestPeople(me.id);
    expect(names(s.followsYou)).toEqual(["Fan"]);
    expect(s.mayKnow.map((p) => [p.name, p.invite, p.mutuals])).toEqual([["Invited", "you_invited", 0], ["Far", undefined, 1]]);
    expect((await suggestPeople(guest.id)).mayKnow.map((p) => [p.name, p.invite])).toEqual([["Mia", "invited_you"]]);
  });

  it("suggests people you share a group chat or a plan with, once they've joined, but never from a date", async () => {
    const [me, hub, cam, pat] = [await join("Mia"), await join("Hub"), await join("Cam"), await join("Pat")];
    for (const [a, b] of [[me, hub], [hub, me], [hub, cam], [cam, hub], [hub, pat], [pat, hub]]) await setFollow(a.id, b.username, true);
    await createGroup(hub.id, { usernames: [me.username, cam.username], title: "Crew" });
    const plan = await createPlan(hub.id, { title: "Bowling", invite: [me.username, pat.username] });
    // Friends in common would suggest them anyway, so end that before looking.
    await setFollow(hub.id, cam.username, false);
    await setFollow(hub.id, pat.username, false);
    const got = async () => (await suggestPeople(me.id)).mayKnow.map((p) => [p.name, p.together]);
    expect(await got()).toEqual([["Cam", "chat"]]);
    await respondToPlan(me.id, plan.id, "in");
    expect(await got()).toEqual([["Cam", "chat"]]);
    await respondToPlan(pat.id, plan.id, "in");
    expect(await got()).toEqual([["Pat", "plan"], ["Cam", "chat"]]);
    await (await db()).query("insert into date_asks (plan_id, ideas) values ($1, '[]')", [plan.id]);
    expect(await got()).toEqual([["Cam", "chat"]]);
    await (await db()).query("update group_chat_members set status = 'left' where user_id = $1", [cam.id]);
    expect(await got()).toEqual([]);
  });

  it("tells you once when someone follows you, and when you become friends", async () => {
    const [a, b] = [await join("Ann"), await join("Ben")];
    const got = async (id: string) => (await listNotifications(id)).items.filter((n) => n.kind === "new_follower").map((n) => n.title);
    await setFollow(a.id, b.username, true);
    await setFollow(a.id, b.username, false);
    await setFollow(a.id, b.username, true);
    expect(await got(b.id)).toEqual(["Ann sent you a friend request"]);
    expect((await getProfile(a.username, b.id))?.followsMe).toBe(true);
    await setFollow(b.id, a.username, true);
    expect(await got(a.id)).toEqual(["You and Ben are friends now"]);
  });
});
