import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { BIG_TRIPS } from "@/lib/guides/travel";
import { exportMyData, deleteMyAccount, listBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { EXTRA_TRIPS } from "@/lib/tripExtras";
import { applyOp, cleanLink, cleanStop, costOf, freshIdeas, LIMITS, MAYBE, type TripData, type TripOp } from "@/lib/tripPlan";
import { emptyTrip, fromGuide, guideDays, pieces, withChoices } from "@/lib/tripStart";
import { changeTrip, createTrip, deleteTrip, editTrip, getTrip, ideasFor, inviteToTrip, joinTrip, leaveTrip, listTrips, peekTrip, startFrom, tripsOn } from "@/lib/tripStore";

const run = (t: TripData, ...ops: TripOp[]) => ops.reduce(applyOp, t);
const add = (to: string, id: string, more = {}): TripOp => ({ op: "addStop", to, stop: { id, title: id, ...more } });
const names = (l: { title: string }[]) => l.map((s) => s.title);

describe("changing a trip", () => {
  const base = run(emptyTrip(1), { op: "addDay", id: "d2" });
  const d1 = base.days[0].id;

  it("adds by time, moves, and swaps without losing anything", () => {
    let t = run(base, add(d1, "late", { time: "20:00" }), add(d1, "early", { time: "09:00" }), add(d1, "whenever"));
    expect(names(t.days[0].stops)).toEqual(["early", "late", "whenever"]);
    t = run(t, { op: "nudgeStop", stopId: "whenever", by: -1 }, { op: "moveStop", stopId: "early", to: "d2" });
    expect(names(t.days[0].stops)).toEqual(["whenever", "late"]);
    expect(names(t.days[1].stops)).toEqual(["early"]);
    t = run(t, { op: "swapStop", stopId: "early", stop: { id: "new", title: "new" } });
    expect(t.days[1].stops[0]).toMatchObject({ title: "new", time: "09:00" });
    expect(names(t.maybe)).toEqual(["early"]);
    // An idea of theirs can be the one swapped in.
    t = run(t, { op: "swapStop", stopId: "new", stop: t.maybe[0] });
    expect([names(t.days[1].stops), names(t.maybe)]).toEqual([["early"], ["new"]]);
    t = run(t, { op: "editStop", stopId: "whenever", stop: { time: "23:00" } });
    expect(names(t.days[0].stops)).toEqual(["late", "whenever"]);
    expect(base.days[0].stops).toEqual([]);
  });

  it("keeps the plans of a day that goes away, and puts an undone removal back in place", () => {
    const t = run(base, add("d2", "a"), add("d2", "b"));
    expect(names(run(t, { op: "days", count: 1, ids: [] }).maybe)).toEqual(["a", "b"]);
    expect(names(run(t, { op: "removeDay", dayId: "d2" }).maybe)).toEqual(["a", "b"]);
    const undo = run(t, { op: "removeStop", stopId: "a" }, { op: "addStop", to: "d2", stop: t.days[1].stops[0], at: 0 });
    expect(undo).toEqual(t);
    expect(() => run(emptyTrip(1), { op: "removeDay", dayId: "x" })).toThrow(/at least one day/);
    expect(() => run(t, { op: "editStop", stopId: "gone", stop: { title: "x" } })).toThrow(/someone else/);
    expect(run(t, { op: "days", count: 999, ids: Array.from({ length: 99 }, (_, i) => `n${i}`) }).days).toHaveLength(LIMITS.days);
  });

  it("only keeps safe links, real times and real costs", () => {
    expect(cleanLink("javascript:alert(1)")).toBe("");
    expect(cleanLink("data:text/html,x.y")).toBe("");
    expect(cleanLink("vizcaya.org/visit")).toBe("https://vizcaya.org/visit");
    expect(cleanStop({ id: "a", title: "x", time: "25:00", cost: -4 })).toMatchObject({ time: "", cost: null });
    expect(() => cleanStop({ id: "a b", title: "x" })).toThrow();
    expect(() => applyOp(base, { op: "addLine", list: "days" as never, id: "x", text: "x" })).toThrow();
    const t = run(base, add(d1, "a", { cost: 20 }), add(d1, "b", { cost: 0 }), add(d1, "c"), add(MAYBE, "d", { cost: 900 }));
    expect(costOf(t)).toEqual({ each: 20, priced: 2, blank: 1 });
  });
});

describe("starting from our guides", () => {
  it.each(BIG_TRIPS.map((g) => [g.id, g] as const))("%s becomes a plan", (_id, g) => {
    const t = fromGuide(g);
    expect(t.days).toHaveLength(guideDays(g));
    expect(t.days.length).toBeGreaterThan(1);
    expect(t.days.flatMap((d) => d.stops).length + t.maybe.length).toBeGreaterThan(3);
    const ids = [...t.days.flatMap((d) => d.stops), ...t.maybe].map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const short = withChoices(t, { days: 1, people: 3, budget: "100-500" });
    expect(short.days).toHaveLength(1);
    expect(short.maybe.length).toBeGreaterThanOrEqual(t.maybe.length);
    expect(short).toMatchObject({ people: 3, budget: "100-500" });
  });
  it("splits sentences where a person would", () => {
    expect(pieces("A show (Cirque, comedy), then St. Pete Pier. Home.")).toEqual(["A show (Cirque, comedy)", "then St. Pete Pier", "Home"]);
  });
  it("only has extras for trips we have", () => {
    for (const id of EXTRA_TRIPS) expect(BIG_TRIPS.some((g) => g.id === id), id).toBe(true);
  });
});

describe("saved trips", () => {
  let a: Awaited<ReturnType<typeof signup>>, b: typeof a, c: typeof a;
  beforeAll(async () => {
    await freshDB();
    const up = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "a fine long one" });
    [a, b, c] = [await up("amy"), await up("bo"), await up("cy")];
    await setFollow(a.id, b.username, true);
    await setFollow(b.id, a.username, true);
  });

  it("starts from one of ours, counts down on the board and offers real extras", async () => {
    expect(await tripsOn()).toBe(true);
    const { id } = await createTrip(a.id, { activityId: "gd_trip-miami", startDate: "2027-03-01", days: 3, people: 2 }, "london");
    const t = await getTrip(a.id, id);
    expect(t).toMatchObject({ owner: true, startDate: "2027-03-01", place: "Miami, Florida, USA" });
    expect(t.data.days).toHaveLength(3);
    const save = async () => (await listBoard(a.id)).find((x) => x.activityId === "gd_trip-miami");
    expect((await save())?.planDate).toBe("2027-03-01");
    await editTrip(a.id, id, { startDate: "2027-03-08" });
    expect((await save())?.planDate).toBe("2027-03-08");
    const ideas = await ideasFor(t, "london");
    expect(freshIdeas(t.data, ideas).length).toBeGreaterThan(2);
    await deleteTrip(a.id, id);
    expect((await save())?.planDate).toBeUndefined();
  });

  it("day trips know the way there and what else is close by", async () => {
    const { id } = await createTrip(a.id, { activityId: "ldn_niagara-falls" }, "london");
    const t = await getTrip(a.id, id);
    expect(t.data.days[0].stops[0].title).toBe("Leave London");
    expect(t.place).toBe("Niagara Falls, Ontario");
    const ideas = await ideasFor(t, "london");
    expect(ideas.map((i) => i.activityId)).toContain("ldn_notl");
    expect(ideas.every((i) => i.link.startsWith("http"))).toBe(true);
  });
  it("names the town and the province, and only offers a plan when there is one", async () => {
    expect((await startFrom("tor_trip-montreal", a.id, "toronto"))?.place).toBe("Montreal, Quebec");
    expect((await startFrom("ldn_komoka", a.id, "london"))?.place).toBe("Komoka Provincial Park, Ontario");
    expect((await startFrom("ldn_st-thomas-rail", a.id, "london"))?.place).toBe("St. Thomas, Ontario");
    expect((await startFrom("gd_trip-punta-cana", a.id, "london"))?.planned).toBe(false);
    expect((await startFrom("gd_trip-miami", a.id, "london"))?.planned).toBe(true);
  });

  it("is private until someone is added or joins, and closes behind them", async () => {
    const { id } = await createTrip(a.id, { place: "Montreal", days: 2 }, "london");
    await expect(getTrip(b.id, id)).rejects.toMatchObject({ status: 404 });
    await expect(changeTrip(b.id, id, { op: "addDay", id: "z" })).rejects.toMatchObject({ status: 404 });
    await expect(inviteToTrip(a.id, id, [c.username])).rejects.toMatchObject({ status: 400 });
    let t = await inviteToTrip(a.id, id, [b.username]);
    expect(t.people).toHaveLength(2);
    expect(t.data.people).toBe(2);
    const code = t.inviteCode;
    expect(await peekTrip(c.id, id, "wrong")).toBeNull();
    expect(Object.keys((await peekTrip(c.id, id, code))!).sort()).toEqual(["days", "from", "place", "startDate", "title"]);
    await joinTrip(c.id, id, code);
    // Two people changing different things at once both keep theirs.
    const day = t.data.days[0].id;
    await Promise.all([changeTrip(b.id, id, add(day, "from-bo")), changeTrip(c.id, id, add(day, "from-cy"))]);
    t = await getTrip(a.id, id);
    expect(names(t.data.days[0].stops).sort()).toEqual(["from-bo", "from-cy"]);
    await expect(deleteTrip(b.id, id)).rejects.toMatchObject({ status: 403 });
    await expect(leaveTrip(b.id, id, c.id)).rejects.toMatchObject({ status: 403 });
    await leaveTrip(a.id, id, c.id);
    await expect(joinTrip(c.id, id, code)).rejects.toMatchObject({ status: 404 });
    await setBlock(a.id, b.username, true);
    await expect(getTrip(b.id, id)).rejects.toMatchObject({ status: 404 });
    await expect(joinTrip(b.id, id, (await getTrip(a.id, id)).inviteCode)).rejects.toMatchObject({ status: 404 });
  });

  it("says what's wrong in words, and comes along in the data download", async () => {
    await expect(createTrip(a.id, {}, "london")).rejects.toMatchObject({ status: 400 });
    await expect(createTrip(a.id, { activityId: "ldn_aeolian" }, "london")).rejects.toMatchObject({ status: 404 });
    const { id } = await createTrip(c.id, { title: "Solo" }, "london");
    await expect(changeTrip(c.id, id, { op: "addStop", to: MAYBE, stop: { id: "q", title: "" } })).rejects.toMatchObject({ status: 400 });
    expect((await exportMyData(c.id)).trips.made).toHaveLength(1);
    await deleteMyAccount(c.id);
    expect(await (await db()).query("select 1 from trips where id = $1", [id])).toHaveLength(0);
  });

  it("everything else works while supabase/046 hasn't been run", async () => {
    const d = await db();
    await d.query("drop table trip_members");
    await d.query("drop table trips");
    expect(await tripsOn()).toBe(false);
    expect(await listTrips(a.id)).toEqual([]);
    expect((await exportMyData(a.id)).trips).toEqual({ made: [], joined: [] });
    await setBlock(b.id, a.username, true);
    await expect(createTrip(a.id, { title: "x" }, "london")).rejects.toMatchObject({ status: 503 });
  });
});
