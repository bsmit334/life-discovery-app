import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, exportMyData, login, saveToBoard, signup, updateBoardItem } from "@/lib/services";
import { setFollow } from "@/lib/social";
import {
  addToSharedBoard, createPlan, createSharedBoard, deletePlan, getPlan, getSharedBoard, inviteToPlan, joinSharedBoard, listFriends, listMyPlans,
  listSharedBoards, removeSharedItem, respondToPlan, setKeen, updatePlan,
} from "@/lib/friends";
import { addDays, getReminderSettings, listNotifications, remindersFor, saveReminderSettings, unreadCount, markRead, weekendFor } from "@/lib/notifications";
import { adminClaims, adminDecide } from "@/lib/claimProof";
import { addDeal, claimListing, claimableSearch, endDeal, listingStats, liveDeals, myListings } from "@/lib/business";
import { createFirstCard, defaultLabel, deleteFirstCard, getFirstCard } from "@/lib/firsts";

async function people() {
  const a = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
  const b = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
  const c = await signup({ email: "cy@test.dev", name: "Cy", password: "test-pass-1" });
  return { a, b, c };
}
const befriend = async (x: { id: string; username: string }, y: { id: string; username: string }) => {
  await setFollow(x.id, y.username, true);
  await setFollow(y.id, x.username, true);
};
const anActivity = async () => (await (await db()).query("select id, title from activities where status = 'published' and address is not null order by id limit 1"))[0];

describe("plans with friends", () => {
  beforeEach(freshDB);

  it("only friends can be invited, invitees get a notification, and RSVPs show who's in", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    await setFollow(a.id, c.username, true); // a follows c, but c doesn't follow back
    expect((await listFriends(a.id)).map((f) => f.username)).toEqual([b.username]);
    const act = await anActivity();
    await expect(createPlan(a.id, { activityId: act.id, invite: [c.username] })).rejects.toThrow(/only invite friends/);
    const plan = await createPlan(a.id, { activityId: act.id, planDate: "2030-01-05", timeText: "7 pm", invite: [b.username] });
    expect(plan.title).toBe(act.title);
    expect(plan.members.map((m) => [m.username, m.status])).toEqual([[a.username, "in"], [b.username, "invited"]]);
    expect(plan.inviteCode).toBeTruthy();

    const inbox = await listNotifications(b.id);
    expect(inbox.items[0].kind).toBe("plan_invite");
    expect(inbox.items[0].url).toBe(`/plan/${plan.id}`);

    // c isn't a member and has no code: can't see it. With the link's code, can see and join.
    expect(await getPlan(plan.id, c.id)).toBeNull();
    expect(await getPlan(plan.id, c.id, "wrong-code-wrong-cod")).toBeNull();
    const viaLink = await getPlan(plan.id, c.id, plan.inviteCode);
    expect(viaLink?.inviteCode).toBeUndefined();
    await respondToPlan(c.id, plan.id, "maybe", plan.inviteCode);
    const afterB = await respondToPlan(b.id, plan.id, "in");
    expect(afterB.members.filter((m) => m.status === "in").map((m) => m.username).sort()).toEqual([a.username, b.username].sort());
    expect((await listNotifications(a.id)).items.some((n) => n.kind === "plan_rsvp")).toBe(true);

    // Only the owner edits; a date change tells the others.
    await expect(updatePlan(b.id, plan.id, { planDate: "2030-02-01" })).rejects.toThrow();
    await updatePlan(a.id, plan.id, { planDate: "2030-02-01" });
    expect((await listNotifications(b.id)).items.some((n) => n.kind === "plan_change")).toBe(true);
    await expect(inviteToPlan(c.id, plan.id, [a.username])).rejects.toThrow(); // c and a aren't friends
    expect((await listMyPlans(b.id)).plans.map((p) => p.id)).toEqual([plan.id]);

    await expect(deletePlan(b.id, plan.id)).rejects.toThrow();
    await deletePlan(a.id, plan.id);
    expect(await getPlan(plan.id, a.id)).toBeNull();
  });
});

describe("shared boards", () => {
  beforeEach(freshDB);

  it("members add ideas and vote; outsiders need the link; owner leaving deletes it", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const board = await createSharedBoard(a.id, { title: "Summer crew", invite: [b.username] });
    expect(board.members.length).toBe(2);
    const act = await anActivity();
    await addToSharedBoard(b.id, board.id, { activityId: act.id });
    await addToSharedBoard(b.id, board.id, { activityId: act.id }); // no duplicate
    const withIdea = await addToSharedBoard(a.id, board.id, { title: "Road trip to Tobermory" });
    expect(withIdea.items.length).toBe(2);
    const idea = withIdea.items.find((i) => i.activityId === act.id)!;
    const voted = await setKeen(a.id, idea.id, true);
    expect(voted.items[0].keen.sort()).toEqual([a.username, b.username].sort());
    expect(voted.items[0].iAmKeen).toBe(true);

    expect(await getSharedBoard(board.id, c.id)).toBeNull();
    const peek = await getSharedBoard(board.id, c.id, board.inviteCode);
    expect(peek?.isMember).toBe(false);
    expect(peek?.items).toEqual([]); // the link shows the name, not the contents, until you join
    await expect(addToSharedBoard(c.id, board.id, { title: "x" })).rejects.toThrow();
    await joinSharedBoard(c.id, board.id, board.inviteCode!);
    expect((await listSharedBoards(c.id)).boards.map((x) => x.id)).toEqual([board.id]);

    await expect(removeSharedItem(c.id, idea.id)).rejects.toThrow(); // c didn't add it and isn't the owner
    await removeSharedItem(a.id, idea.id); // owner can

    // A plan from the board can invite board members who aren't mutual friends.
    const plan = await createPlan(a.id, { title: "Tobermory", invite: [c.username], fromBoardId: board.id });
    expect(plan.members.length).toBe(2);
  });
});

describe("reminders", () => {
  beforeEach(freshDB);

  it("reminds once per plan date, respects settings, and sends the weekend message on Friday", async () => {
    const { a } = await people();
    await (await db()).query("update preferences set onboarded = true where user_id = $1", [a.id]).catch(() => {});
    await (await db()).query("insert into preferences (user_id, onboarded) values ($1, true) on conflict (user_id) do update set onboarded = true", [a.id]);
    const act = await anActivity();
    const item = await saveToBoard(a.id, act.id, "planning");
    const thursday = "2030-01-03"; // a Thursday
    expect(weekendFor(thursday)).toBe("2030-01-05");
    expect(weekendFor("2030-01-07")).toBeNull(); // Monday
    await updateBoardItem(a.id, item.id, { planDate: addDays(thursday, 1) });

    expect(await remindersFor(a.id, thursday)).toBe(1); // tomorrow's plan (the weekend message waits for Friday)
    expect(await remindersFor(a.id, thursday)).toBe(0); // no repeats
    expect(await remindersFor(a.id, addDays(thursday, 1))).toBe(1); // Friday: the weekend message; the plan was already reminded
    expect(await remindersFor(a.id, addDays(thursday, 2))).toBe(0); // Saturday: no second weekend message
    const items = (await listNotifications(a.id)).items;
    expect(items.map((n) => n.kind).sort()).toEqual(["plan_reminder", "weekly_picks"]);
    expect(items.find((n) => n.kind === "plan_reminder")!.title).toBe(`Tomorrow: ${act.title}`);
    expect(await unreadCount(a.id)).toBe(2);
    await markRead(a.id);
    expect(await unreadCount(a.id)).toBe(0);

    await saveReminderSettings(a.id, { weeklyPicks: false });
    expect((await getReminderSettings(a.id)).weeklyPicks).toBe(false);
    expect(await remindersFor(a.id, addDays(thursday, 7))).toBe(0);
  });
});

describe("business dashboard", () => {
  beforeEach(freshDB);

  it("claims are reviewed by an admin, then the owner posts deals and sees totals only", async () => {
    const { a, b } = await people();
    const { user: admin } = await login("admin@demo.local", "admin-test-pass");
    const act = await anActivity();
    expect((await claimableSearch(act.title.slice(0, 6))).some((x) => x.id === act.id)).toBe(true);
    await expect(claimListing(a.id, { activityId: act.id, businessName: "X", contactEmail: "x@x.co" })).rejects.toThrow(/confirm/);
    const claim = await claimListing(a.id, { activityId: act.id, businessName: "Owner Co", contactEmail: "owner@owner.co", confirm: true });
    await expect(addDeal(a.id, act.id, { title: "Half price" })).rejects.toThrow(); // not approved yet
    await expect(adminDecide(a.id, claim.id, true, "me")).rejects.toThrow(); // not an admin
    expect((await adminClaims(admin.id))!.map((c) => c.id)).toEqual([claim.id]);
    await expect(adminDecide(admin.id, claim.id, true)).rejects.toThrow(/No check has passed/);
    await adminDecide(admin.id, claim.id, true, "Met the owner in person");
    expect((await myListings(a.id)).map((x) => x.id)).toContain(act.id);
    expect((await listNotifications(a.id)).items[0].kind).toBe("claim");
    await expect(claimListing(b.id, { activityId: act.id, businessName: "Y", contactEmail: "y@y.co", confirm: true })).rejects.toThrow(/already managed/);

    const deal = await addDeal(a.id, act.id, { title: "2-for-1 Tuesdays", url: "javascript:alert(1)" });
    expect(deal.url).toBeUndefined();
    expect((await liveDeals(act.id)).map((x) => x.title)).toEqual(["2-for-1 Tuesdays"]);
    await expect(endDeal(b.id, deal.id)).rejects.toThrow();
    await expect(listingStats(b.id, act.id)).rejects.toThrow();
    const stats = await listingStats(a.id, act.id);
    expect(Object.keys(stats)).toEqual(["views7", "views30", "saves30", "plans30", "taps30", "posts", "likes"]);
    await endDeal(a.id, deal.id);
    expect(await liveDeals(act.id)).toEqual([]);
  });
});

describe("first cards and privacy", () => {
  beforeEach(freshDB);

  it("makes a shareable card that only shows a first name when asked, and goes with the account", async () => {
    const { a, b } = await people();
    expect(defaultLabel("Beginner wheel-throwing night")).toBe("beginner wheel-throwing night");
    expect(defaultLabel("London Knights game")).toBe("London Knights game");
    const card = await createFirstCard(a.id, { label: "My first pottery class", triedOn: "2026-12-19" });
    expect(card.label).toBe("pottery class");
    expect(card.name).toBeUndefined();
    const named = await createFirstCard(a.id, { label: "open mic", showName: true });
    expect((await getFirstCard(named.id))!.name).toBe("Ann");
    await deleteFirstCard(b.id, card.id); // not theirs: nothing happens
    expect(await getFirstCard(card.id)).not.toBeNull();

    await befriend(a, b);
    await createPlan(a.id, { title: "Bowling", invite: [b.username] });
    const exported = await exportMyData(a.id);
    expect(exported.plansWithFriends.length).toBe(1);
    expect(exported.firstCards.length).toBe(2);
    await deleteMyAccount(a.id);
    expect(await getFirstCard(card.id)).toBeNull();
    expect((await listMyPlans(b.id)).plans).toEqual([]);
  });
});

describe("first card labels", () => {
  it("pulls the blank out of how people describe it", () => {
    expect(defaultLabel("Went to my first open mic")).toBe("open mic");
    expect(defaultLabel("First aid course")).toBe("first aid course");
  });
});
