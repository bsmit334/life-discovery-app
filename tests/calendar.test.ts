import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { calendarOf, connect, connection, disconnect, exportCalendar, openFeed, renewLink, setInclude } from "@/lib/calendar";
import { bookingEntry, calendarText, cleanInclude, connectLinks, entryFrom, eventEntry, fileLink, googleLink, outlookLink, readerOf, timesIn, whenText, type CalendarEntry } from "@/lib/calendarKinds";
import { parseIcs } from "@/lib/feeds";
import { addPiece } from "@/lib/boardBlocks";
import { answerAsk, askOut } from "@/lib/dateAsk";
import { db } from "@/lib/db";
import { createPlan, deletePlan, respondToPlan, updatePlan } from "@/lib/friends";
import { addDays, cancelGoing, cityToday, setGoing } from "@/lib/going";
import { saveHome } from "@/lib/planHome";
import { addNight, pickOption } from "@/lib/planStops";
import { getPlan } from "@/lib/friends";
import { allPublished, deleteMyAccount, listBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setRsvp } from "@/lib/cityEvents";
import { createTrip } from "@/lib/tripStore";

const SITE = "https://x.test";
const one = (e: Partial<CalendarEntry> = {}): CalendarEntry => ({ uid: "plan-1", title: "Dinner", date: "2027-01-15", path: "/plan/1", ...e });

describe("calendar entries", () => {
  it("reads times only when they can't mean two things", () => {
    const cases: [string, ReturnType<typeof timesIn>][] = [
      ["7 pm", { start: 1140 }], ["7:30pm", { start: 1170 }], ["8:00 p.m.", { start: 1200 }], ["around 19:00", { start: 1140 }],
      ["7-10 pm", { start: 1140, end: 1320 }], ["7:00 pm to 9:30 pm", { start: 1140, end: 1290 }], ["11-2 pm", { start: 660, end: 840 }], ["10 pm to 2 am", { start: 1320, end: 1560 }],
      ["Doors 7 pm, show 8 pm", { start: 1140 }], ["1 am", { start: 1500 }], ["12 pm", { start: 720 }], ["6 am", { start: 360 }],
      ["7:30", null], ["evening", null], ["", null], ["after 6", null], ["25 pm", null],
    ];
    for (const [text, want] of cases) expect(timesIn(text), text).toEqual(want);
  });

  it("writes the right hour in winter and summer, and past midnight", () => {
    expect(calendarText([one({ start: 1140 })], SITE)).toContain("DTSTART:20270116T000000Z\r\nDTEND:20270116T020000Z");
    expect(calendarText([one({ date: "2027-07-15", start: 1140 })], SITE)).toContain("DTSTART:20270715T230000Z");
    expect(calendarText([one({ start: 1500 })], SITE)).toContain("DTSTART:20270116T060000Z");
    const day = calendarText([one({ lastDate: "2027-01-17" })], SITE);
    expect(day).toContain("DTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270118");
  });

  it("escapes, folds and reads back with our own calendar reader", () => {
    const text = calendarText([one({ title: "Sushi, sake; and \\ karaoke é".repeat(4), place: "Aeolian Hall, London", maybe: true }), one({ uid: "plan-2", title: "b" })], SITE, "Lively");
    for (const l of text.split("\r\n")) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain("STATUS:TENTATIVE");
    const back = parseIcs(text);
    expect(back).toHaveLength(2);
    expect(back[0].title).toMatch(/^Maybe: Sushi, sake; and/);
  });

  it("puts events on sensible days", () => {
    const e = { id: "ldn_e", title: "Show", venue: "Aeolian Hall", startsOn: "2027-01-23", timeText: "8:00 p.m." };
    expect(eventEntry(e)).toMatchObject({ date: "2027-01-23", start: 1200, place: "Aeolian Hall, London, ON" });
    expect(eventEntry({ ...e, endsOn: "2027-01-25" })).toMatchObject({ lastDate: "2027-01-25", title: "Show" });
    expect(eventEntry({ ...e, endsOn: "2027-01-25" }).start).toBeUndefined();
    const long = eventEntry({ ...e, endsOn: "2027-03-20" }, "2027-02-02");
    expect(long).toMatchObject({ date: "2027-02-02", title: "Show (on until Mar 20)" });
    expect(long.lastDate).toBeUndefined();
  });

  it("keeps flights all day, with the hour in the name, and leaves out codes and homes", () => {
    const b = { type: "flight" as const, title: "Flight to Calgary", start: "2027-02-01", end: null, time: "07:30", place: "YYZ", code: "SECRET1", cost: "$300", link: null, note: "aisle" };
    const e = bookingEntry("b1", b)!;
    expect(e).toMatchObject({ title: "Flight to Calgary, 7:30 am", place: "YYZ" });
    expect(e.start).toBeUndefined();
    expect(JSON.stringify(e)).not.toMatch(/SECRET1|aisle|300/);
    expect(bookingEntry("b2", { ...b, type: "table", place: "Mike's place" })).toMatchObject({ start: 450, place: undefined });
    expect(bookingEntry("b3", { ...b, start: null })).toBeNull();
  });

  it("makes links for each calendar, and reads its own file link back", () => {
    const e = one({ start: 1140, end: 1300, place: "Aeolian Hall, London" });
    expect(entryFrom(new URL(fileLink(e), SITE).searchParams)).toEqual(e);
    expect(entryFrom(new URLSearchParams({ title: "x", date: "2027-02-31" }))).toBeNull();
    expect(entryFrom(new URLSearchParams({ title: "x", date: "2027-02-03", path: "//evil.test" }))!.path).toBe("/home");
    expect(entryFrom(new URLSearchParams({ title: "x\r\nATTACH:y", date: "2027-02-03", id: "a\r\nb" }))).toMatchObject({ title: "x ATTACH:y", uid: "ab" });
    expect(new URL(googleLink(e, SITE)).searchParams.get("dates")).toBe("20270116T000000Z/20270116T024000Z");
    expect(new URL(outlookLink(one(), SITE)).searchParams.get("allday")).toBe("true");
    const l = connectLinks("https://x.test/calendar/feed/abc.ics");
    expect(l.apple).toBe("webcal://x.test/calendar/feed/abc.ics");
    expect(new URL(l.google).searchParams.get("cid")).toBe(l.apple);
    expect(new URL(l.outlook).searchParams.get("url")).toBe("https://x.test/calendar/feed/abc.ics");
    expect(whenText({ date: "2027-01-01", start: 1140, end: 1290 })).toBe("7 pm to 9:30 pm");
  });

  it("knows which calendar is asking", () => {
    expect(readerOf("Google-Calendar-Importer")).toBe("google");
    expect(readerOf("iOS/18.1 (22B83) dataaccessd/1.0")).toBe("apple");
    expect(readerOf("macOS/15.1 (24B83) CalendarAgent/1174")).toBe("apple");
    expect(readerOf("Microsoft.Exchange/15.20 (Win64)")).toBe("outlook");
    expect(readerOf("ICSx5/2.2")).toBe("other");
    expect(readerOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1")).toBeNull();
  });
});

describe("a connected calendar", () => {
  let ann: { id: string; username: string }, bo: { id: string; username: string };
  let spots: { id: string; title: string }[];
  const soon = () => addDays(cityToday(), 3);
  const all = cleanInclude({ schedules: true });
  const titles = async (id: string, include = all) => (await calendarOf(id, include)).map((e) => e.title);
  const token = (feed: string) => feed.match(/feed\/([\w-]+)\.ics$/)![1];
  beforeEach(async () => {
    await freshDB();
    ann = await signup({ email: "ann@test.dev", name: "Ann", password: "a fine long one" });
    bo = await signup({ email: "bo@test.dev", name: "Bo", password: "a fine long one" });
    await setFollow(ann.id, bo.username, true);
    await setFollow(bo.id, ann.username, true);
    spots = (await allPublished("london")).filter((a) => a.placeKind === "eatery").slice(0, 4);
  });

  it("opens with its own link only, and stops when it's changed, turned off, suspended or deleted", async () => {
    expect((await connection(ann.id)).connected).toBe(false);
    const c = await connect(ann.id);
    expect((await connect(ann.id)).feed).toBe(c.feed);
    const t = token(c.feed!);
    expect((await openFeed(t, "Google-Calendar-Importer"))?.userId).toBe(ann.id);
    expect(Object.keys((await connection(ann.id)).readers)).toEqual(["google"]);
    await openFeed(t, "Mozilla/5.0 Safari");
    expect(Object.keys((await connection(ann.id)).readers)).toEqual(["google"]);
    expect(await openFeed(`${t.slice(0, -1)}${t.endsWith("a") ? "b" : "a"}`, "")).toBeNull();
    expect(await openFeed("' or 1=1", "")).toBeNull();
    const next = token((await renewLink(ann.id)).feed!);
    expect(await openFeed(t, "")).toBeNull();
    await setInclude(ann.id, { maybe: false, junk: 1 });
    expect((await openFeed(next, ""))?.include).toEqual({ maybe: false, trips: true, board: true, schedules: false });
    expect(JSON.stringify(await exportCalendar(ann.id))).not.toContain(next);
    const d = await db();
    await d.query("update users set suspended_at = now() where id = $1", [ann.id]);
    expect(await openFeed(next, "")).toBeNull();
    await d.query("update users set suspended_at = null where id = $1", [ann.id]);
    await disconnect(ann.id);
    expect(await openFeed(next, "")).toBeNull();
    const last = token((await connect(ann.id)).feed!);
    await deleteMyAccount(ann.id);
    expect(await openFeed(last, "")).toBeNull();
  });

  it("follows a plan as people answer, and as it moves and is called off", async () => {
    const p = await createPlan(ann.id, { title: "Bowling", planDate: soon(), timeText: "7-9 pm", note: "Code for the gate is 4411", invite: [bo.username] });
    expect(await titles(bo.id)).toEqual([]);
    await respondToPlan(bo.id, p.id, "maybe");
    expect((await calendarOf(bo.id, all))[0]).toMatchObject({ title: "Bowling", maybe: true });
    expect(await titles(bo.id, cleanInclude({ maybe: false }))).toEqual([]);
    await respondToPlan(bo.id, p.id, "in");
    const before = (await calendarOf(bo.id, all))[0];
    expect(before).toMatchObject({ start: 1140, end: 1260, maybe: false });
    await updatePlan(ann.id, p.id, { planDate: addDays(soon(), 1) });
    expect((await calendarOf(bo.id, all))[0]).toMatchObject({ uid: before.uid, date: addDays(soon(), 1) });
    expect(JSON.stringify(await calendarOf(bo.id, all))).not.toContain("4411");
    await respondToPlan(bo.id, p.id, "out");
    expect(await titles(bo.id)).toEqual([]);
    await deletePlan(ann.id, p.id);
    expect(await titles(ann.id)).toEqual([]);
  });

  it("never holds a home address, however it was added", async () => {
    const home = await createPlan(ann.id, { title: "Watch party", planDate: soon(), timeText: "8 pm" });
    await saveHome(ann.id, home.id, { address: "88 Hidden Crescent", detail: "Buzz 12" });
    const night = await createPlan(ann.id, { title: "Night out", planDate: soon() });
    await addNight(ann.id, night.id, { stops: [
      { kind: "food", timeText: "7 pm", ideas: [{ kind: "place", id: spots[0].id, title: spots[0].title }] },
      { kind: "other", timeText: "10 pm", ideas: [], typed: { title: "Kim's", address: "77 Hidden Lane", unit: "4B", home: true } },
    ] });
    let plan = (await getPlan(night.id, ann.id))!;
    for (const s of plan.night.stops) await pickOption(ann.id, night.id, s.options[0].id);
    const list = await calendarOf(ann.id, all);
    const text = calendarText(list, SITE, "Lively");
    expect(text.replace(/\r\n /g, "")).not.toMatch(/Hidden|Buzz|Kim|4B/);
    expect(list.find((e) => e.title === "Night out")).toMatchObject({ start: 1140, end: 1440 });
    expect(list.find((e) => e.title === "Night out")!.place).toContain(spots[0].title);
    expect(list.find((e) => e.title === "Watch party")!.notes).toEqual(["The address is on the plan in Lively."]);
  });

  it("shows a date to both people without saying it's a date, and only after a yes", async () => {
    const { id } = await askOut(ann.id, { to: "Bo", note: "You mentioned it", ideas: [{ kind: "place", id: spots[0].id }], days: [soon()], timeText: "7 pm" });
    expect(await titles(ann.id)).toEqual([]);
    await answerAsk(id, { userId: bo.id }, { status: "yes", idea: 0, day: soon() });
    for (const u of [ann, bo]) {
      const list = await calendarOf(u.id, all);
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ title: spots[0].title, start: 1140 });
      expect(JSON.stringify(list)).not.toMatch(/\bBo\b|\bAnn\b|mentioned|date night|go out/);
    }
  });

  it("shows a night out once, and drops it when it's cancelled", async () => {
    const g = await setGoing(ann.id, { activityId: spots[1].id, night: soon(), visibility: "private" });
    expect(await titles(ann.id)).toEqual([spots[1].title]);
    await cancelGoing(ann.id, g.id);
    expect(await titles(ann.id)).toEqual([]);
    expect((await listBoard(ann.id)).find((b) => b.activityId === spots[1].id)?.planDate).toBeFalsy();
    // A day they picked themselves since then stays.
    const again = await setGoing(ann.id, { activityId: spots[1].id, night: soon() });
    await (await db()).query("update board_items set plan_date = $2 where user_id = $1", [ann.id, addDays(soon(), 5)]);
    await cancelGoing(ann.id, again.id);
    expect((await calendarOf(ann.id, all)).map((e) => e.date)).toEqual([addDays(soon(), 5)]);
  });

  it("holds events, trips and bookings, each only for the person they belong to", async () => {
    const [ev] = await (await db()).query("select id, title from city_events where status = 'published' and starts_on > current_date + 1 and ends_on is null order by starts_on limit 1");
    await setRsvp(ann.id, ev.id, "going");
    await createTrip(ann.id, { title: "Montreal", place: "Montreal, Quebec", startDate: addDays(soon(), 10), days: 3, blank: true }, "london");
    await addPiece(ann.id, { kind: "booking", section: "travel", data: { type: "hotel", title: "Hotel X", start: addDays(soon(), 10), end: addDays(soon(), 12), time: "15:00", code: "ABC999", place: "1 Rue X" } });
    const list = await calendarOf(ann.id, all);
    expect(list.map((e) => e.title)).toEqual(expect.arrayContaining(["Montreal", "Hotel X, 3 pm"]));
    expect(list.some((e) => e.path === `/events/${ev.id}`)).toBe(true);
    expect(list.find((e) => e.title === "Montreal")!.lastDate).toBe(addDays(soon(), 12));
    expect(JSON.stringify(list)).not.toContain("ABC999");
    expect(await titles(ann.id, cleanInclude({ trips: false, board: false }))).toHaveLength(1);
    expect(await titles(bo.id)).toEqual([]);
  });

  it("stays quiet online until supabase/050 has run", async () => {
    await (await db()).query("drop table calendar_feeds");
    expect(await connection(ann.id)).toMatchObject({ available: false, connected: false });
    await expect(connect(ann.id)).rejects.toMatchObject({ status: 503 });
    expect(await openFeed("a".repeat(43), "")).toBeNull();
  });
});
