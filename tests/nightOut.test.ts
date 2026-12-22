import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { allPublished, deleteMyAccount, exportMyData, saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { createPlan, getPlan, respondToPlan, updatePlan } from "@/lib/friends";
import { listNotifications } from "@/lib/notifications";
import { addDays, cityToday } from "@/lib/going";
import { km } from "@/lib/geo";
import { CITIES } from "@/lib/cities";
import { clock, finalTimes, hop, startOf, minutesOf, nightCalendar } from "@/lib/nightKinds";
import { addStopWithIdeas, freshIdeas, nightAreas, planNight, spotPicker, stopKindsOf } from "@/lib/nightOut";
import { addOption, pickOption, removeOption, removeStop, reopenNight, setStopTime, settleNight, vote } from "@/lib/planStops";

async function crew() {
  const make = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });
  const [ann, bo, cy] = [await make("ann"), await make("bo"), await make("cy")];
  for (const [x, y] of [[ann, bo], [bo, ann]]) await setFollow(x.id, y.username, true);
  return { ann, bo, cy };
}
const soon = () => addDays(cityToday(), 3);

describe("times and distances", () => {
  it("reads and writes night times, with after midnight counted as the same night", () => {
    expect(clock(19 * 60 + 30)).toBe("7:30 pm");
    expect(clock(25 * 60)).toBe("1 am");
    expect(minutesOf("7:30 PM")).toBe(1170);
    expect(minutesOf("1 am")).toBe(1500);
    expect(minutesOf("around 8")).toBeNull();
    expect(startOf("", "Steve Patterson (7:30 pm)")).toBe("7:30 pm");
    expect(startOf("See their site", "Comedy")).toBeUndefined();
    // Dinner at 7 can't come before a 7:30 show, so it moves; drinks stay where they were.
    expect(finalTimes([{ timeText: "7 pm" }, { timeText: "9 pm", startsAt: "7:30 pm" }, { timeText: "11 pm" }])).toEqual(["6 pm", "7:30 pm", "11 pm"]);
    expect(finalTimes([{ timeText: "7 pm" }, { timeText: "" }])).toEqual(["7 pm", ""]);
    expect(hop(0.3)).toBe("About 5 min walk");
    expect(hop(4)).toBe("About 5.2 km away");
  });
});

describe("planning a night out", () => {
  beforeEach(freshDB);

  it("builds each stop from real places close together, and only invites friends", async () => {
    const { ann, bo, cy } = await crew();
    const plan = await planNight(ann.id, { dates: [soon()], start: 18 * 60 + 30, vibe: "big", area: "downtown", invite: [bo.username, cy.username] }, "london");
    expect(plan.planDate).toBe(soon());
    expect(plan.night.stops.map((s) => [s.kind, s.timeText])).toEqual([["food", "6:30 pm"], ["activity", "8:30 pm"], ["dance", "10:30 pm"]]);
    expect(plan.members.map((m) => m.username).sort()).toEqual([ann.username, bo.username].sort());
    const area = nightAreas(await allPublished("london"), "london").find((a) => a.id === "downtown")!;
    for (const s of plan.night.stops) {
      expect(s.options.length).toBeGreaterThan(0);
      expect(new Set(s.options.map((o) => o.refId)).size).toBe(s.options.length);
      for (const o of s.options) {
        expect(o.kind === "custom").toBe(false);
        expect(o.votes).toBe(0);
        if (s.kind === "food") expect(km(area, { lat: o.lat!, lng: o.lng! })).toBeLessThan(2.5);
      }
    }
    expect((await listNotifications(bo.id)).items[0].kind).toBe("plan_invite");
  });

  it("keeps it alcohol-free when asked", async () => {
    const { ann } = await crew();
    const plan = await planNight(ann.id, { dates: [soon()], vibe: "dinner", dry: true, area: "richmond-row" }, "london");
    expect(plan.night.stops.map((s) => s.kind)).toEqual(["food", "sweet"]);
  });

  it("works in Toronto with Toronto places", async () => {
    const { ann } = await crew();
    const plan = await planNight(ann.id, { dates: [soon()], vibe: "big" }, "toronto");
    for (const o of plan.night.stops.flatMap((s) => s.options)) {
      expect(o.refId!.startsWith("tor_")).toBe(true);
      expect(km(CITIES.toronto.center, { lat: o.lat!, lng: o.lng! })).toBeLessThan(25);
    }
  });

  it("puts what's on that night first, and works around its time", async () => {
    const { ann } = await crew();
    const d = await db();
    const date = soon();
    await d.query("delete from city_events"); // only the two below
    await d.query("insert into city_events (id, title, category, starts_on, time_text, venue, source, status) values ('cev_t','Test Comedy Night','nightlife',$1,'8 pm','Rum Runners','curated','published')", [date]);
    await d.query("insert into city_events (id, title, category, starts_on, time_text, venue, source, status) values ('cev_am','Morning Expo','nightlife',$1,'9 am','Rum Runners','curated','published')", [date]);
    const plan = await planNight(ann.id, { dates: [date], vibe: "fun", area: "downtown" }, "london");
    const act = plan.night.stops.find((s) => s.kind === "activity")!;
    expect(act.options[0]).toMatchObject({ kind: "event", refId: "cev_t" });
    expect(act.options[0].lat).toBeTruthy(); // from the venue's listing
    expect(act.options.some((o) => o.refId === "cev_am")).toBe(false);

    const around = await planNight(ann.id, { dates: [date], eventId: "cev_t" }, "london");
    expect(around.title).toBe("Test Comedy Night");
    expect(around.night.stops.map((s) => [s.kind, s.timeText])).toEqual([["food", "6 pm"], ["activity", "8 pm"], ["drinks", "10 pm"]]);
    expect(around.night.stops[1].options.map((o) => o.refId)).toEqual(["cev_t"]);

    // Moving the plan to another day takes the event off.
    const moved = await updatePlan(ann.id, plan.id, { planDate: addDays(date, 1) });
    expect(moved.night.stops.flatMap((s) => s.options).some((o) => o.refId === "cev_t")).toBe(false);
  });

  it("friends vote, the most votes leads, and locking it in tells everyone", async () => {
    const { ann, bo, cy } = await crew();
    let plan = await planNight(ann.id, { dates: [soon()], vibe: "dinner", area: "downtown", invite: [bo.username] }, "london");
    const [food, drinks] = plan.night.stops;
    await expect(vote(cy.id, plan.id, food.options[0].id, true)).rejects.toThrow(/not found/i);
    await vote(bo.id, plan.id, food.options[1].id, true);
    await vote(bo.id, plan.id, food.options[1].id, true); // twice is still one vote
    plan = (await getPlan(plan.id, bo.id))!;
    expect(plan.night.stops[0].leadId).toBe(food.options[1].id);
    expect(plan.night.stops[0].options[1]).toMatchObject({ votes: 1, mine: true });
    expect((await listNotifications(ann.id)).items.some((n) => /Everyone has voted/.test(n.title))).toBe(true);

    // A spot of their own counts too, and only they or the maker can take it off.
    await addOption(bo.id, plan.id, { stopId: drinks.id, title: "Bo's place" });
    plan = (await getPlan(plan.id, bo.id))!;
    const own = plan.night.stops[1].options.find((o) => o.title === "Bo's place")!;
    expect(own).toMatchObject({ kind: "custom", votes: 1, addedBy: "you", canRemove: true });
    await expect(removeOption(bo.id, plan.id, food.options[0].id)).rejects.toThrow(/Only the person/);
    // Someone with just the link sees listed places, never a typed-in one or who voted.
    const peek = (await getPlan(plan.id, cy.id, plan.inviteCode))!;
    expect(peek.night.stops[1].options.some((o) => o.title === "Bo's place")).toBe(false);
    expect(peek.night.stops.flatMap((s) => s.options).every((o) => o.voters.length === 0)).toBe(true);

    await expect(settleNight(bo.id, plan.id, plan.night, {})).rejects.toThrow(/Only the person/);
    await pickOption(ann.id, plan.id, food.options[0].id);
    plan = (await getPlan(plan.id, ann.id))!;
    expect(plan.night.stops[0].leadId).toBe(food.options[0].id);
    await settleNight(ann.id, plan.id, plan.night, {});
    plan = (await getPlan(plan.id, bo.id))!;
    expect(plan.night.settled).toBe(true);
    const note = (await listNotifications(bo.id)).items.find((n) => n.title.startsWith("It's set"))!;
    expect(note.body).toContain(food.options[0].title);
    expect(note.body).toContain("Bo's place");
    await expect(vote(bo.id, plan.id, food.options[1].id, true)).rejects.toThrow(/locked in/);
    const ics = nightCalendar(plan.title, plan.planDate!, plan.night, "https://x.test/plan/1");
    expect(ics).toContain(`DTSTART:${plan.planDate!.replace(/-/g, "")}T190000`);

    await reopenNight(ann.id, plan.id);
    await vote(bo.id, plan.id, food.options[1].id, false);
    // Someone who can't make it stops counting.
    await vote(bo.id, plan.id, food.options[2]?.id ?? food.options[1].id, true);
    await respondToPlan(bo.id, plan.id, "out");
    plan = (await getPlan(plan.id, ann.id))!;
    expect(plan.night.settled).toBe(false);
    expect(plan.night.stops.flatMap((s) => s.options).every((o) => o.votes === 0)).toBe(true);
    await expect(vote(bo.id, plan.id, food.options[0].id, true)).rejects.toThrow(/can't make it/);
  });

  it("votes on which night, and the winner becomes the day", async () => {
    const { ann, bo } = await crew();
    const [d1, d2] = [soon(), addDays(soon(), 1)];
    let plan = await planNight(ann.id, { dates: [d2, d1], vibe: "dinner", invite: [bo.username] }, "london");
    expect(plan.planDate).toBeUndefined();
    expect(plan.night.nights.map((n) => [n.date, n.votes])).toEqual([[d1, 1], [d2, 1]]);
    await vote(bo.id, plan.id, plan.night.nights[1].optionId, true);
    plan = (await getPlan(plan.id, ann.id))!;
    await settleNight(ann.id, plan.id, plan.night, {});
    plan = (await getPlan(plan.id, ann.id))!;
    expect(plan.planDate).toBe(d2);
    expect(plan.night.nights).toEqual([]);
    await expect(planNight(ann.id, { dates: [addDays(cityToday(), -1)] }, "london")).rejects.toThrow();
  });

  it("the maker shapes the stops; swapping keeps spots people voted for", async () => {
    const { ann, bo } = await crew();
    let plan = await planNight(ann.id, { dates: [soon()], vibe: "dinner", area: "downtown", invite: [bo.username] }, "london");
    const food = plan.night.stops[0];
    await vote(bo.id, plan.id, food.options[0].id, true);
    await freshIdeas(bo.id, plan.id, food.id, "london");
    plan = (await getPlan(plan.id, ann.id))!;
    const after = plan.night.stops[0].options.map((o) => o.refId);
    expect(after).toContain(food.options[0].refId);
    expect(after).not.toContain(food.options[1].refId);
    expect(after.length).toBe(food.options.length);

    await expect(addStopWithIdeas(bo.id, plan.id, { kind: "sweet" }, "london")).rejects.toThrow(/Only the person/);
    await addStopWithIdeas(ann.id, plan.id, { kind: "sweet" }, "london");
    plan = (await getPlan(plan.id, ann.id))!;
    expect(plan.night.stops[2]).toMatchObject({ kind: "sweet", timeText: "11 pm" });
    await setStopTime(ann.id, plan.id, plan.night.stops[2].id, "8 pm");
    plan = (await getPlan(plan.id, ann.id))!;
    expect(plan.night.stops.map((s) => s.kind)).toEqual(["food", "sweet", "drinks"]);
    await removeStop(ann.id, plan.id, plan.night.stops[1].id);
    expect((await getPlan(plan.id, ann.id))!.night.stops).toHaveLength(2);
  });

  it("an ordinary plan can grow into a night, and the picker offers saves and search", async () => {
    const { ann } = await crew();
    await saveToBoard(ann.id, "ldn_palasad");
    const plan = await createPlan(ann.id, { activityId: "ldn_palasad", planDate: soon(), timeText: "8 pm" });
    expect(plan.night.stops).toEqual([]);
    await addStopWithIdeas(ann.id, plan.id, { kind: "food" }, "london");
    const now = (await getPlan(plan.id, ann.id))!;
    expect(now.night.stops[0].options.map((o) => o.refId)).toEqual(["ldn_palasad"]);
    expect(now.night.stops[1].options.length).toBe(3);
    const pick = await spotPicker(ann.id, plan.id, now.night.stops[1].id, "", "london");
    expect(pick.saved.map((s) => s.id)).toContain("ldn_palasad");
    expect(pick.ideas.length).toBeGreaterThan(3);
    expect((await spotPicker(ann.id, plan.id, now.night.stops[1].id, "axe throwing", "london")).results.map((r) => r.id)).toContain("ldn_batl");
    const thai = (await spotPicker(ann.id, plan.id, now.night.stops[1].id, "thai", "london")).results;
    expect(thai[0].id.startsWith("eat_")).toBe(true); // not the Muay Thai gym
  });

  it("is in the data download and goes with the account", async () => {
    const { ann, bo } = await crew();
    const plan = await planNight(ann.id, { dates: [soon()], vibe: "dinner", invite: [bo.username] }, "london");
    await vote(bo.id, plan.id, plan.night.stops[0].options[0].id, true);
    expect((await exportMyData(bo.id)).nightsOut.votes).toHaveLength(1);
    await deleteMyAccount(bo.id);
    expect(await (await db()).query("select 1 from plan_votes")).toHaveLength(0);
    await deleteMyAccount(ann.id);
    expect(await (await db()).query("select 1 from plan_stops")).toHaveLength(0);
  });

  it("before the database update, plans still work and the planner says it isn't on yet", async () => {
    const { ann } = await crew();
    const d = await db();
    await d.query("drop table plan_votes");
    await d.query("drop table plan_options");
    await d.query("drop table plan_stops");
    await d.query("alter table group_plans drop column settled_at, drop column area");
    const plan = await createPlan(ann.id, { title: "Bowling", planDate: soon() });
    expect(plan.night.stops).toEqual([]);
    expect((await updatePlan(ann.id, plan.id, { planDate: addDays(soon(), 1) })).planDate).toBe(addDays(soon(), 1));
    await expect(planNight(ann.id, { dates: [soon()] }, "london")).rejects.toMatchObject({ status: 503 });
  });
});

describe("what counts as a night out", () => {
  beforeEach(freshDB);
  it("leaves out halls for hire, adult clubs and places that closed", async () => {
    const all = [...(await allPublished("toronto")), ...(await allPublished("london"))];
    const used = all.filter((a) => stopKindsOf(a, 1).length);
    expect(used.some((a) => /gentlem|spearment|guvernment|wedding|banquet/i.test(a.title))).toBe(false);
    expect(used.every((a) => a.lat != null && a.placeKind !== "trip")).toBe(true);
  });
});
