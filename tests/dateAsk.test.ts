import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { answerAsk, askLink, askOut, callOff, dateCalendar, datesOn, loadAsk, offerDays } from "@/lib/dateAsk";
import { clearOldAsks } from "@/lib/dateAskStore";
import { db } from "@/lib/db";
import { createPlan, exportTogether, listMyPlans } from "@/lib/friends";
import { addDays, cityToday } from "@/lib/going";
import { getSharedPage } from "@/lib/growth";
import { getThread, sendMessage } from "@/lib/messages";
import { dateSpots } from "@/lib/nightOut";
import { newGuestKey } from "@/lib/planGuests";
import { allPublished, deleteMyAccount, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";

const tomorrow = () => addDays(cityToday(), 1);
const later = () => addDays(cityToday(), 3);

describe("asking someone out", () => {
  let ann: { id: string; username: string }, bo: { id: string; username: string }, place: { id: string; title: string };
  beforeEach(async () => {
    await freshDB();
    ann = await signup({ email: "ann@test.dev", name: "Ann", password: "a fine long one" });
    bo = await signup({ email: "bo@test.dev", name: "Bo", password: "a fine long one" });
    place = (await allPublished("london")).find((a) => a.placeKind === "eatery")!;
  });
  const ask = (more = {}) => askOut(ann.id, { to: "Sam", note: "You mentioned this place", ideas: [{ kind: "place", id: place.id }, { kind: "own", title: "Walk by the river" }], days: [tomorrow(), later()], timeText: "7 pm", ...more });
  const alerts = async (id: string) => (await (await db()).query("select title from notifications where user_id = $1 and kind in ('plan_rsvp','plan_change') order by created_at", [id])).map((r) => r.title);

  it("takes one yes without an account, and shows it only to the two of them", async () => {
    const { id, token } = await ask();
    const sam = { key: newGuestKey() }, other = { key: newGuestKey() };
    expect(await loadAsk(id, sam)).toMatchObject({ viewer: "open", status: "waiting", toName: "Sam", ideas: [{ title: place.title, days: [tomorrow(), later()] }, { title: "Walk by the river" }] });
    const done = await answerAsk(id, sam, { status: "yes", name: "Sam", idea: 0, day: later() });
    expect(done).toMatchObject({ viewer: "answered", status: "yes", picked: { name: "Sam", day: later(), idea: { title: place.title, timeText: "7 pm" } } });
    expect(await loadAsk(id, { userId: ann.id })).toMatchObject({ viewer: "host", picked: { name: "Sam", day: later() } });
    expect(await alerts(ann.id)).toEqual(["Sam said yes"]);
    expect((await listMyPlans(ann.id)).plans[0]).toMatchObject({ title: "Ann and Sam", planDate: later(), date: "yes" });

    const seen = JSON.stringify([await loadAsk(id, other), await getSharedPage(token)]);
    for (const secret of [place.title, "Sam", later(), "river", "mentioned"]) expect(seen.replace("Want to go out, Sam?", "")).not.toContain(secret);
    await expect(answerAsk(id, other, { status: "yes", name: "Zed", idea: 0, day: later() })).rejects.toMatchObject({ status: 409 });
    expect(await dateCalendar(id, other)).toBeNull();
    expect(await dateCalendar(id, sam)).toMatchObject({ title: `${place.title} with Ann`, planDate: later() });
  });

  it("checks what's picked, and what's written", async () => {
    const { id } = await ask();
    const sam = { key: newGuestKey() };
    await expect(answerAsk(id, sam, { status: "yes", name: "Sam", idea: 7, day: later() })).rejects.toThrow(/one of the ideas/);
    await expect(answerAsk(id, sam, { status: "yes", name: "Sam", idea: 0, day: addDays(cityToday(), 2) })).rejects.toThrow(/one of the days/);
    await expect(answerAsk(id, sam, { status: "yes", idea: 0, day: later() })).rejects.toThrow(/first name/);
    await expect(answerAsk(id, { userId: ann.id }, { status: "yes", idea: 0, day: later() })).rejects.toThrow(/your own/);
    await expect(ask({ ideas: [] })).rejects.toThrow(/at least one idea/);
    await expect(ask({ days: [] })).rejects.toThrow(/at least one day/);
    await expect(ask({ days: ["2020-01-01"] })).rejects.toThrow(/next few months/);
    await expect(ask({ note: "text me at 519-555-0134" })).rejects.toThrow(/phone numbers/);
    await expect(ask({ ideas: [{ kind: "own", title: "www.example.com" }] })).rejects.toThrow(/links/);
    // Nothing half-made is left behind.
    expect((await listMyPlans(ann.id)).plans).toHaveLength(1);
  });

  it("lets them say no quietly, or ask for another day", async () => {
    const { id } = await ask();
    const sam = { key: newGuestKey() };
    expect(await answerAsk(id, sam, { status: "later" })).toMatchObject({ viewer: "answered", status: "later" });
    expect(await offerDays(ann.id, id, { days: [addDays(cityToday(), 6)], timeText: "" })).toMatchObject({ status: "waiting", timeText: "" });
    expect(await loadAsk(id, sam)).toMatchObject({ status: "waiting", days: [addDays(cityToday(), 6)] });
    await answerAsk(id, sam, { status: "no" });
    await expect(offerDays(ann.id, id, { days: [later()] })).rejects.toThrow(/already answered/);
    await expect(offerDays(bo.id, id, { days: [later()] })).rejects.toMatchObject({ status: 404 });
    expect((await loadAsk(id, { key: newGuestKey() }))?.status).toBe("waiting"); // nobody else learns of the no
    expect((await alerts(ann.id)).at(-1)).toBe("Sam said not this time");
  });

  it("works between members, and blocks hold", async () => {
    await setFollow(ann.id, bo.username, true);
    await setFollow(bo.id, ann.username, true);
    const { id, token } = await ask({ to: "" });
    await sendMessage(ann.id, bo.username, { share: { kind: "plan", id } });
    const thread = await getThread(bo.id, ann.username);
    expect(thread.messages[0].share).toMatchObject({ title: "Want to go out?", url: `/s/${token}` });
    expect(JSON.stringify(thread)).not.toContain("code=");
    await answerAsk(id, { userId: bo.id }, { status: "yes", idea: 1, day: tomorrow() });
    expect((await listMyPlans(bo.id)).plans[0]).toMatchObject({ title: "Ann and Bo", date: "yes", myStatus: "in" });
    expect((await loadAsk(id, { userId: ann.id }))?.picked?.username).toBe(bo.username);
    await callOff(ann.id, id);
    expect(await alerts(bo.id)).toEqual(["Ann called off your date"]);
    expect(await loadAsk(id, { userId: bo.id })).toMatchObject({ status: "off", picked: undefined });
    await setBlock(bo.id, ann.username, true);
    expect(await loadAsk(id, { userId: bo.id })).toBeNull();
    await expect(answerAsk(id, { userId: bo.id }, { status: "no" })).rejects.toMatchObject({ status: 404 });
  });

  it("forgets names later, and when an account is deleted", async () => {
    const first = await ask();
    await answerAsk(first.id, { key: newGuestKey() }, { status: "yes", name: "Sam", idea: 0, day: tomorrow() });
    const d = await db();
    await d.query("update group_plans set plan_date = current_date - 31 where id = $1", [first.id]);
    await clearOldAsks();
    expect(JSON.stringify(await d.query("select a.*, p.title, p.note from date_asks a join group_plans p on p.id = a.plan_id"))).not.toMatch(/Sam|mentioned/);
    const second = await ask({ to: "Bo" });
    await answerAsk(second.id, { userId: bo.id }, { status: "yes", idea: 0, day: tomorrow() });
    expect(JSON.stringify((await exportTogether(ann.id)).dates)).toContain("Bo");
    await deleteMyAccount(bo.id);
    expect((await d.query("select title from group_plans where id = $1", [second.id]))[0].title).toBe("A date");
  });

  it("keeps an event to its own day", async () => {
    const d = await db();
    const [e] = await d.query("select id, title from city_events where status = 'published' and kind = 'event' and id not like 'tor_%' and starts_on > current_date and (ends_on is null or ends_on = starts_on) order by starts_on limit 1");
    await d.query("update city_events set starts_on = $2, ends_on = $2, source = 'member', time_text = '7:30 pm' where id = $1", [e.id, later()]);
    const { id } = await ask({ ideas: [{ kind: "event", id: e.id }], days: [] });
    expect((await loadAsk(id, {}))?.ideas[0]).toMatchObject({ days: [later()], timeText: "7:30 pm" });
    await answerAsk(id, { key: newGuestKey() }, { status: "yes", name: "Sam", idea: 0, day: later() });
    expect((await listMyPlans(ann.id)).plans[0]).toMatchObject({ planDate: later(), timeText: "7:30 pm" });
  });

  it("offers ideas, and searches for more", async () => {
    const some = await dateSpots(ann.id, "", "london");
    expect(some.ideas.length).toBeGreaterThan(3);
    expect(new Set(some.ideas.map((x) => x.id)).size).toBe(some.ideas.length);
    expect((await dateSpots(ann.id, place.title, "london")).results.map((x) => x.id)).toContain(place.id);
  });

  it("stays hidden until supabase/047 has run, and ordinary plans don't notice", async () => {
    await (await db()).query("drop table date_asks");
    expect(await datesOn()).toBe(false);
    await expect(ask()).rejects.toMatchObject({ status: 503 });
    const p = await createPlan(ann.id, { title: "Bowling" });
    expect((await listMyPlans(ann.id)).plans).toMatchObject([{ id: p.id, going: 1 }]);
    expect(await loadAsk(p.id, { userId: ann.id })).toBeNull();
    expect(await askLink(p.id)).toBeUndefined();
    await clearOldAsks();
    await deleteMyAccount(bo.id);
  });
});
