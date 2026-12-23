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
import { nightParts } from "@/lib/calendarKinds";
import { clock, finalTimes, hop, startOf, minutesOf } from "@/lib/nightKinds";
import { clearOldSpots } from "@/lib/planSpots";
import { looksLikeAddress, spotFrom, withUnit } from "@/lib/ownPlace";
import { inviteToPlan } from "@/lib/friends";
import { createShareLink, getSharedPage } from "@/lib/growth";
import { addStopWithIdeas, freshIdeas, nightAreas, planNight, putSpot, spotPicker, stopKindsOf } from "@/lib/nightOut";
import { addOption, editStop, moveStop, pickOption, removeOption, removeStop, reopenNight, shareSpot, settleNight, vote } from "@/lib/planStops";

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
    const parts = nightParts(plan.night);
    expect(parts.start).toBe(19 * 60);
    expect(JSON.stringify(parts)).toContain(food.options[0].title);
    expect(JSON.stringify(parts)).not.toContain("Bo's place");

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
    await editStop(ann.id, plan.id, plan.night.stops[2].id, { timeText: "8 pm" });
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

  it("takes any address as a spot, and a home's address reaches only the people it should", async () => {
    const { ann, bo, cy } = await crew();
    const di = await signup({ email: "di@test.dev", name: "di", password: "test-pass-1" });
    for (const [x, y] of [[bo, cy], [cy, bo], [bo, di], [di, bo]]) await setFollow(x.id, y.username, true);
    const made = await planNight(ann.id, { dates: [soon()], vibe: "dinner", invite: [bo.username] }, "london");
    await respondToPlan(bo.id, made.id, "in");
    await inviteToPlan(bo.id, made.id, [cy.username]);
    await setFollow(ann.id, di.username, true); await setFollow(di.id, ann.username, true);
    await inviteToPlan(ann.id, made.id, [di.username]);
    const stopId = made.night.stops[0].id;
    // Bo hosts. The street typed into the name never travels as the name.
    await putSpot(bo.id, made.id, { stopId, title: "88 Secret St", unit: "4B", detail: "Buzz 204", home: true, address: "88 Secret St, London" }, "london");
    const spot = async (id: string) => (await getPlan(made.id, id))!.night.stops[0].options.find((o) => o.kind === "custom")!;
    expect(await spot(bo.id)).toMatchObject({ title: "bo's place", address: "88 Secret St, London, Unit 4B", own: { detail: "Buzz 204", canEdit: true, others: [{ username: di.username, shown: false }] } });
    expect((await spot(ann.id)).address).toContain("88 Secret St"); // whoever made the plan
    expect((await spot(cy.id)).address).toContain("88 Secret St"); // Bo invited them
    const hidden = await spot(di.id); // Ann invited them, so it's Bo's call
    expect(JSON.stringify(hidden)).not.toMatch(/Secret|4B|204/);
    expect(hidden.own).toMatchObject({ home: true });
    const optionId = hidden.id;
    await expect(shareSpot(ann.id, made.id, optionId, di.username, true)).rejects.toMatchObject({ status: 403 });
    await shareSpot(bo.id, made.id, optionId, di.username, true);
    expect((await spot(di.id)).address).toContain("88 Secret St");
    await respondToPlan(di.id, made.id, "out");
    expect((await spot(di.id)).address).toBeUndefined();
    await respondToPlan(di.id, made.id, "in");
    await shareSpot(bo.id, made.id, optionId, "everyone", false);
    expect((await spot(di.id)).address).toBeUndefined();

    // Only Bo can change it, and nothing public or in an alert carries it.
    await expect(putSpot(ann.id, made.id, { optionId, title: "x", address: "1 Other St", home: true }, "london")).rejects.toMatchObject({ status: 403 });
    await vote(ann.id, made.id, optionId, true);
    await settleNight(ann.id, made.id, (await getPlan(made.id, ann.id))!.night, {});
    await putSpot(bo.id, made.id, { optionId, title: "Bo's", address: "88 Secret St, London", unit: "5C", home: true }, "london"); // still editable once locked in
    expect((await spot(ann.id)).address).toBe("88 Secret St, London, Unit 5C");
    const link = await createShareLink(ann.id, "plan", made.id);
    const shared = (await getSharedPage(link.token))!;
    expect(JSON.stringify(shared)).not.toMatch(/Secret|Unit \d|Bo's/);
    // The link says the first stop is private. It doesn't name a spot that lost the vote.
    expect(shared.kind === "plan" && shared.stops[0]).toMatchObject({ label: "Food", spot: undefined, private: true });
    for (const u of [ann, bo, cy, di]) expect(JSON.stringify(await listNotifications(u.id))).not.toMatch(/Secret|Unit \d/);
    expect((await exportMyData(bo.id)).spotAddresses).toHaveLength(1);
    expect((await exportMyData(ann.id)).spotAddresses).toHaveLength(0);

    const d = await db();
    await d.query("update group_plans set plan_date = current_date - 6");
    await clearOldSpots();
    expect(await d.query("select 1 from plan_spots")).toHaveLength(1);
    await d.query("update group_plans set plan_date = current_date - 8");
    await clearOldSpots();
    expect(await d.query("select 1 from plan_spots")).toHaveLength(0);
  });

  it("a public place's address shows to everyone in the plan, and not on the link", async () => {
    const { ann, bo } = await crew();
    const p = await planNight(ann.id, { dates: [soon()], vibe: "dinner", invite: [bo.username] }, "london");
    await putSpot(ann.id, p.id, { stopId: p.night.stops[0].id, title: "Legion hall", address: "499 Hill St", unit: "Suite 2" }, "london");
    const seen = (await getPlan(p.id, bo.id))!.night.stops[0].options.find((o) => o.kind === "custom")!;
    expect(seen).toMatchObject({ title: "Legion hall", address: "499 Hill St, Suite 2", own: { home: false, canEdit: false } });
    expect(JSON.stringify(await getSharedPage((await createShareLink(ann.id, "plan", p.id)).token))).not.toMatch(/Legion|Hill St/);
    await expect(putSpot(ann.id, p.id, { stopId: p.night.stops[0].id, unit: "4" }, "london")).rejects.toMatchObject({ status: 400 });
  });

  it("builds a night from your own list of stops, then renames, notes, times and reorders them", async () => {
    const { ann, bo } = await crew();
    let p = await planNight(ann.id, { dates: [soon()], title: "Priya's birthday", near: "Downtown", invite: [bo.username], stops: [
      { kind: "drinks", timeText: "9:15 pm" },
      { kind: "other", label: "Pre-drinks", timeText: "5:30 pm", spot: { address: "12 King St", unit: "7", home: true } },
      { kind: "food", timeText: "7 pm" },
    ] }, "london");
    expect(p.title).toBe("Priya's birthday");
    expect(p.night.stops.map((s) => [s.label, s.timeText])).toEqual([["Pre-drinks", "5:30 pm"], ["Food", "7 pm"], ["Drinks", "9:15 pm"]]);
    expect(p.night.stops[0].options).toMatchObject([{ title: "ann's place", address: "12 King St, Unit 7", mine: true, addedBy: "you" }]);
    expect(p.night.stops[1].options).toHaveLength(3);
    await moveStop(ann.id, p.id, p.night.stops[2].id, -1);
    p = (await getPlan(p.id, ann.id))!;
    expect(p.night.stops.map((s) => [s.label, s.timeText])).toEqual([["Pre-drinks", "5:30 pm"], ["Drinks", "7 pm"], ["Food", "9:15 pm"]]);
    const food = p.night.stops[2].id;
    await editStop(ann.id, p.id, food, { label: "Late dinner", note: "Booked for 8", timeText: "9:15 pm" });
    await expect(editStop(bo.id, p.id, food, { note: "x" })).rejects.toMatchObject({ status: 403 });
    await settleNight(ann.id, p.id, p.night, {});
    await editStop(ann.id, p.id, food, { note: "Booked for 9 now" });
    await expect(editStop(ann.id, p.id, food, { timeText: "10 pm" })).rejects.toMatchObject({ status: 400 });
    p = (await getPlan(p.id, bo.id))!;
    expect(p.night.stops[2]).toMatchObject({ label: "Late dinner", note: "Booked for 9 now" });
    expect(JSON.stringify(await getSharedPage((await createShareLink(ann.id, "plan", p.id)).token))).not.toMatch(/Late dinner|Booked/);
    await expect(planNight(ann.id, { dates: [soon()], near: "Nowhere at all" }, "london")).rejects.toMatchObject({ status: 400 });
  });

  it("before addresses are switched on, spots can still be typed in by name", async () => {
    const { ann } = await crew();
    const d = await db();
    await d.query("drop table plan_spots");
    await d.query("alter table plan_stops drop column label, drop column note");
    const p = await planNight(ann.id, { dates: [soon()], stops: [{ kind: "food", timeText: "7 pm", spot: { title: "Sam's place", home: true } }, { kind: "drinks", timeText: "9 pm" }] }, "london");
    expect(p.night.custom).toBe(false);
    expect(p.night.stops[0].options[0].title).toBe("Sam's place");
    await editStop(ann.id, p.id, p.night.stops[1].id, { timeText: "10:10 pm" });
    await expect(putSpot(ann.id, p.id, { stopId: p.night.stops[1].id, title: "Hall", address: "499 Hill St" }, "london")).rejects.toMatchObject({ status: 503 });
    expect((await exportMyData(ann.id)).spotAddresses).toEqual([]);
  });

  it("before the database update, plans still work and the planner says it isn't on yet", async () => {
    const { ann } = await crew();
    const d = await db();
    await d.query("drop table plan_spots");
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

describe("reading a typed-in place", () => {
  it("tells an address from a name, and writes units the way people do", () => {
    expect(looksLikeAddress("12 King St W")).toBe(true);
    expect(looksLikeAddress("Sam's place")).toBe(false);
    expect(spotFrom("204-88 York St")).toMatchObject({ address: "204-88 York St", title: "", home: true });
    expect(spotFrom("Sam's place")).toMatchObject({ title: "Sam's place", home: true });
    expect(spotFrom("Legion hall").home).toBe(false);
    expect(withUnit("1 A St", "4B")).toBe("1 A St, Unit 4B");
    expect(withUnit("1 A St", "Apt 4")).toBe("1 A St, Apt 4");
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
