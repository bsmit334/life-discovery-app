import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addDays, cityToday } from "@/lib/dates";
import { calendarFile, cityTimeToUtc, parseSchedule } from "@/lib/pageKinds";
import { addItems, addSection, adminHideItem, followSection, nextDates, pageItem, pageSection, pageSections, removeItem, removeSection, updateItem, updateSection } from "@/lib/pages";
import { createPlan, getPlan } from "@/lib/friends";
import { createGroup, listGroups, openPlanChat, sendToGroup } from "@/lib/groupChats";
import { sendMessage } from "@/lib/messages";
import { setBlock } from "@/lib/blocks";
import { listNotifications, remindersFor } from "@/lib/notifications";
import { exportMyData, login, signup } from "@/lib/services";
import { setFollow, updateProfile } from "@/lib/social";

describe("reading a pasted schedule", () => {
  const today = "2026-12-22";
  const one = (l: string) => parseSchedule(l, today)[0].item;
  it("reads the usual ways people write a game", () => {
    expect(one("Sat Jan 9, 7:30 pm, vs Rangers, Thompson Arena, home")).toEqual({ title: "vs Rangers", date: "2027-01-09", startTime: "19:30", endTime: undefined, venue: "Thompson Arena", side: "home" });
    expect(one("2027-02-05\t19:00\tvs Wolves\tBudweiser Gardens\tAway")).toMatchObject({ title: "vs Wolves", date: "2027-02-05", startTime: "19:00", venue: "Budweiser Gardens", side: "away" });
    expect(one("Friday, January 15, 2027 @ Spitfires 8pm")).toMatchObject({ title: "at Spitfires", date: "2027-01-15", startTime: "20:00", side: "away" });
    expect(one("15 Jan 6:00-7:30 pm - Beginner skate - Western Fair")).toMatchObject({ title: "Beginner skate", date: "2027-01-15", startTime: "18:00", endTime: "19:30", venue: "Western Fair" });
    expect(one("1/9/2027, 11 am to 1 pm, Open house")).toMatchObject({ title: "Open house", startTime: "11:00", endTime: "13:00" });
    expect(one("Jan 9 7:30 vs Rangers (away)")).toMatchObject({ title: "vs Rangers", startTime: "19:30", side: "away" });
    expect(one("Dec 28, U18 vs London 67s")).toMatchObject({ title: "U18 vs London 67s", date: "2026-12-28", startTime: undefined });
    expect(one("Nov 30, vs Kings")).toMatchObject({ date: "2026-11-30" });
  });
  it("says so instead of guessing when it can't read a line", () => {
    expect(parseSchedule("Home opener\nFeb 30, vs Kings\nJan 9", today).map((l) => !!l.problem)).toEqual([true, true, true]);
  });
});

describe("calendar files", () => {
  it("uses the right hour in winter and summer, and marks cancelled dates", () => {
    expect(cityTimeToUtc("2027-01-09", "19:30").toISOString()).toBe("2027-01-10T00:30:00.000Z");
    expect(cityTimeToUtc("2027-07-09", "19:30").toISOString()).toBe("2027-07-09T23:30:00.000Z");
    const item = { id: "a", sectionId: "s", title: "vs Rangers; final, maybe", detail: "", priceText: "", date: "2027-01-09", startTime: "19:30", venue: "Arena", result: "", status: "cancelled" as const };
    const f = calendarFile("Team", "Team", [item], () => "https://x.ca/i");
    expect(f).toContain("DTSTART:20270110T003000Z");
    expect(f).toContain("SUMMARY:Cancelled: Team: vs Rangers\\; final\\, maybe");
    expect(f).toContain("STATUS:CANCELLED");
    expect(f.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
  });
});

async function setup() {
  const mk = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });
  const [team, fan, pal, stranger] = [await mk("team"), await mk("fan"), await mk("pal"), await mk("stranger")];
  for (const [u, n] of [[team, "team_ldn"], [fan, "fan_a"], [pal, "pal_a"], [stranger, "stranger_a"]] as const) await updateProfile(u.id, { username: n, ...(u === team && { name: "London Flyers", accountType: "business" as const }) });
  await setFollow(fan.id, "pal_a", true);
  await setFollow(pal.id, "fan_a", true);
  const s = await addSection(team.id, { kind: "schedule", title: "Games" });
  const soon = addDays(cityToday(), 5);
  const [game] = await addItems(team.id, s.id, [{ title: "vs Rangers", date: soon, startTime: "19:30", venue: "Thompson Arena", side: "home" }]);
  const { user: admin } = await login("admin@demo.local", "admin-test-pass");
  return { team, fan, pal, stranger, admin, s, soon, game };
}
const notes = async (id: string, kind: string) => (await listNotifications(id)).items.filter((n) => n.kind === kind);

describe("business page sections", () => {
  beforeEach(freshDB);

  it("only business accounts can have them, and only the owner can change them", async () => {
    const { team, fan, s, game } = await setup();
    await expect(addSection(fan.id, { kind: "products" })).rejects.toThrow(/business accounts/);
    await expect(addItems(fan.id, s.id, [{ title: "x", date: "2027-01-01" }])).rejects.toThrow(/not found/i);
    await expect(updateItem(fan.id, game.id, { title: "x" })).rejects.toThrow(/not found/i);
    await expect(removeItem(fan.id, game.id)).rejects.toThrow(/not found/i);
    await expect(updateSection(fan.id, s.id, { title: "x" })).rejects.toThrow(/not found/i);
    await expect(removeSection(fan.id, s.id)).rejects.toThrow(/not found/i);
    // Switching back to a personal account takes the sections off the page but keeps them.
    await updateProfile(team.id, { accountType: "person" });
    expect(await pageSections(team.id, "guest")).toEqual([]);
    expect(await pageItem(game.id, "guest")).toBeNull();
    await updateProfile(team.id, { accountType: "business" });
    expect(await pageSections(team.id, "guest")).toHaveLength(1);
  });

  it("checks links, dates and words, and a pasted schedule is all or nothing", async () => {
    const { team, s, soon } = await setup();
    const p = await addSection(team.id, { kind: "products" });
    const [jersey] = await addItems(team.id, p.id, [{ title: "Home jersey", priceText: "$80", url: "flyers.ca/shop", date: soon }]);
    expect(jersey).toMatchObject({ url: "https://flyers.ca/shop", priceText: "$80", date: undefined });
    await expect(addItems(team.id, p.id, [{ title: "x", url: "javascript:alert(1)" }])).rejects.toThrow(/web address/);
    await expect(addItems(team.id, p.id, [{ title: "x", imagePath: "u/someone/aaaaaaaaaaaaaaaaaaaaaaaa.jpg" }])).rejects.toThrow(/Pick a photo/);
    await expect(addItems(team.id, s.id, [{ title: "ok", date: soon }, { title: "bad", date: "2027-02-30" }])).rejects.toThrow(/Pick a date for bad/);
    await expect(addItems(team.id, s.id, [{ title: "I will rape you", date: soon }])).rejects.toThrow();
    expect((await pageSections(team.id, "guest"))[0].items).toHaveLength(1);
  });

  it("puts sections and products in the owner's order", async () => {
    const { team, s } = await setup();
    const p = await addSection(team.id, { kind: "products" });
    const [a, b] = await addItems(team.id, p.id, [{ title: "A" }, { title: "B" }]);
    await updateItem(team.id, b.id, { move: -1 });
    await updateSection(team.id, p.id, { move: -1 });
    const out = await pageSections(team.id, "guest");
    expect(out.map((x) => x.id)).toEqual([p.id, s.id]);
    expect(out[0].items.map((x) => x.id)).toEqual([b.id, a.id]);
    expect(nextDates(out)[0].title).toBe("vs Rangers");
  });

  it("invites friends to a game as a normal plan, and says when the game moves or is called off", async () => {
    const { team, fan, pal, stranger, soon, game, s } = await setup();
    await expect(createPlan(fan.id, { pageItemId: game.id, invite: ["stranger_a"] })).rejects.toThrow(/only invite friends/);
    const plan = await createPlan(fan.id, { pageItemId: game.id, note: "Meet at 7", invite: ["pal_a"] });
    expect(plan).toMatchObject({ title: "London Flyers: vs Rangers", planDate: soon, timeText: "7:30 pm", note: "Meet at 7. At Thompson Arena.", pageItem: { id: game.id, moved: false, cancelled: false } });
    expect(await notes(pal.id, "plan_invite")).toHaveLength(1);
    await followSection(stranger.id, s.id, true);

    await updateItem(team.id, game.id, { detail: "Bring a toque" }); // nothing that changes anyone's evening
    expect(await notes(pal.id, "schedule_change")).toHaveLength(0);
    const later = addDays(soon, 1);
    await updateItem(team.id, game.id, { date: later });
    for (const u of [fan, pal, stranger]) expect((await notes(u.id, "schedule_change"))[0].body).toMatch(/^Moved from/);
    expect((await notes(pal.id, "schedule_change"))[0].url).toBe(`/plan/${plan.id}`);
    expect((await getPlan(plan.id, pal.id))!.pageItem!.moved).toBe(true);
    expect(await notes(team.id, "schedule_change")).toHaveLength(0);

    await expect(removeItem(team.id, game.id)).rejects.toThrow(/cancelled instead/);
    await expect(removeSection(team.id, s.id)).rejects.toThrow(/cancelled first/);
    await updateItem(team.id, game.id, { cancelled: true });
    expect((await notes(fan.id, "schedule_change")).some((n) => n.title.startsWith("Cancelled"))).toBe(true);
    await expect(createPlan(stranger.id, { pageItemId: game.id })).rejects.toThrow(/cancelled/);
    await removeItem(team.id, game.id);
    expect((await getPlan(plan.id, fan.id))!.pageItem).toBeUndefined();
  });

  it("followers get one reminder, not two when they also have a plan", async () => {
    const { fan, pal, s, soon, game } = await setup();
    await followSection(fan.id, s.id, true);
    await followSection(pal.id, s.id, true);
    await createPlan(pal.id, { pageItemId: game.id });
    for (const u of [fan, pal]) {
      await remindersFor(u.id, addDays(soon, -1));
      await remindersFor(u.id, soon);
      expect(await notes(u.id, "plan_reminder")).toHaveLength(1);
    }
    expect((await notes(fan.id, "plan_reminder"))[0].title).toBe("Tomorrow: London Flyers, vs Rangers");
  });

  it("sends a schedule or a game to a chat as a card", async () => {
    const { fan, s, game } = await setup();
    expect((await sendMessage(fan.id, "pal_a", { share: { kind: "schedule", id: s.id } })).share).toMatchObject({ title: "London Flyers: Games", url: `/u/team_ldn/s/${s.id}` });
    expect((await sendMessage(fan.id, "pal_a", { share: { kind: "event", id: game.id } })).share).toMatchObject({ title: "London Flyers: vs Rangers", url: `/u/team_ldn/i/${game.id}` });
    await expect(sendMessage(fan.id, "pal_a", { share: { kind: "event", id: "nope" } })).rejects.toThrow(/isn't available/);
  });

  it("shares the whole schedule into a group chat, and a game's plan has its own chat", async () => {
    const { fan, pal, s, game } = await setup();
    const { chatId } = await createGroup(fan.id, { usernames: ["pal_a"], title: "Hockey crew" });
    expect((await sendToGroup(fan.id, chatId, { share: { kind: "schedule", id: s.id } })).share).toMatchObject({ kind: "schedule", title: "London Flyers: Games" });
    expect(JSON.stringify(await listGroups(pal.id))).toContain("Sent a page section: London Flyers: Games");
    const plan = await createPlan(fan.id, { pageItemId: game.id, invite: ["pal_a"] });
    expect((await openPlanChat(pal.id, plan.id)).url).toMatch(/^\/messages\/g\//);
  });

  it("is gone for blocked people, and when a curator takes it down", async () => {
    const { team, fan, admin, s, game } = await setup();
    await setBlock(team.id, "fan_a", true);
    expect(await pageItem(game.id, fan.id)).toBeNull();
    expect(await pageSection(s.id, fan.id)).toBeNull();
    await expect(followSection(fan.id, s.id, true)).rejects.toThrow(/isn't available/);
    await expect(adminHideItem(fan.id, game.id, true)).rejects.toThrow(/Admins only/);
    await adminHideItem(admin.id, game.id, true);
    expect(await pageItem(game.id, "guest")).toBeNull();
    expect((await pageSections(team.id, "guest"))[0].items).toEqual([]);
    // The owner still sees it, but can't put it back up.
    expect((await updateItem(team.id, game.id, { cancelled: false, title: "Again" })).status).toBe("hidden");
    await adminHideItem(admin.id, game.id, false);
    expect(await pageItem(game.id, "guest")).not.toBeNull();
  });

  it("the site still works before the database update has run", async () => {
    const { team, fan, s, game } = await setup();
    const d = await db();
    await d.query("alter table group_plans drop column page_item_id");
    await d.query("drop table page_section_follows, page_items, page_sections");
    expect(await pageSections(team.id, fan.id)).toEqual([]);
    expect(await pageItem(game.id, fan.id)).toBeNull();
    await expect(addSection(team.id, { kind: "events" })).rejects.toMatchObject({ status: 503 });
    await expect(followSection(fan.id, s.id, false)).rejects.toMatchObject({ status: 503 });
    const plan = await createPlan(fan.id, { title: "Dinner", planDate: cityToday(), invite: ["pal_a"] });
    await remindersFor(fan.id);
    expect(plan.pageItem).toBeUndefined();
    expect(await notes(fan.id, "plan_reminder")).toHaveLength(1);
  });

  it("your data download includes your page and the schedules you follow", async () => {
    const { team, fan, s } = await setup();
    await followSection(fan.id, s.id, true);
    const mine = JSON.stringify(await exportMyData(team.id));
    expect(mine).toContain("vs Rangers");
    expect(JSON.stringify(await exportMyData(fan.id))).toContain('"schedulesFollowed":[{"username":"team_ldn"');
  });
});
