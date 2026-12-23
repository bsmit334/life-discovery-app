import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { exportMyData, saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { getEvent, setRsvp } from "@/lib/cityEvents";
import { addDays, cityToday, goingFor, goingOut, placesGoing, purgePast, setGoing } from "@/lib/going";
import { savedIds, savedPlaces } from "@/lib/saved";
import { forgetSpot, usualSpots } from "@/lib/usual";

type P = { id: string; username: string };
const person = async (n: string) => (await signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" })) as P;
const places = async (n: number) => (await (await db()).query("select id, title from activities where status = 'published' and address is not null and id like 'ldn\\_%' order by id limit $1", [n])) as { id: string; title: string }[];
const befriend = async (x: P, y: P) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
const past = async (u: P, activity: string, ago: number, id = `${u.id}${ago}${activity}`) =>
  (await db()).query("insert into night_plans (id, user_id, activity_id, night, visibility) values ($1,$2,$3,$4,'friends')", [id, u.id, activity, addDays(cityToday(), -ago)]);
const today = cityToday();

describe("numbers never point at one person", () => {
  beforeEach(freshDB);

  it("strangers see a number from three people on, on places, the map and Going out", async () => {
    const [a, b, c, me] = [await person("ann"), await person("bo"), await person("cy"), await person("me")];
    const [spot] = await places(1);
    await setGoing(a.id, { activityId: spot.id, night: today });
    await setGoing(b.id, { activityId: spot.id, night: today });
    for (const who of [me.id, "guest"]) {
      expect(await goingFor(spot.id, who)).toMatchObject({ total: 0, nights: [], people: [] });
      expect(await placesGoing(who, [today], "london")).toEqual([]);
      expect((await goingOut(who, [today], "london")).spots).toEqual([]);
    }
    await setGoing(c.id, { activityId: spot.id, night: today, visibility: "private" }); // Only me never counts
    expect((await goingFor(spot.id, me.id)).total).toBe(0);
    await setGoing(c.id, { activityId: spot.id, night: today });
    expect((await goingFor(spot.id, me.id)).total).toBe(3);
    expect((await goingFor(spot.id, "guest")).people).toEqual([]);
    expect(await placesGoing(me.id, [today], "london")).toEqual([{ id: spot.id, count: 3, people: [], mine: false }]);
    // A friend of Ann's sees Ann, and nothing about the two others.
    await befriend(me, a);
    expect(await goingFor(spot.id, me.id)).toMatchObject({ total: 1 });
    const [m] = await placesGoing(me.id, [today], "london");
    expect(m).toMatchObject({ count: 1, people: [{ username: a.username }] });
  });

  it("three people on three nights isn't a crowd", async () => {
    const [a, b, c, me] = [await person("ann"), await person("bo"), await person("cy"), await person("me")];
    const [spot] = await places(1);
    for (const [i, p] of [a, b, c].entries()) await setGoing(p.id, { activityId: spot.id, night: addDays(today, i) });
    expect((await goingFor(spot.id, me.id)).total).toBe(0);
    expect(await placesGoing(me.id, [today, addDays(today, 1), addDays(today, 2)], "london")).toEqual([]);
  });

  it("events follow the same rule", async () => {
    const [a, b, c, me] = [await person("ann"), await person("bo"), await person("cy"), await person("me")];
    const [ev] = await (await db()).query("select id from city_events where status = 'published' and starts_on >= $1 and not hosted order by starts_on limit 1", [today]);
    await setRsvp(a.id, ev.id, "going");
    await setRsvp(b.id, ev.id, "going");
    expect((await getEvent(ev.id, me.id))!.going).toBe(0);
    expect((await getEvent(ev.id, a.id))!.going).toBe(1);
    await setRsvp(c.id, ev.id, "going");
    expect((await getEvent(ev.id, me.id))!.going).toBe(3);
    expect((await getEvent(ev.id, "guest"))!.going).toBe(3);
    await (await db()).query("update city_events set hosted = true where id = $1", [ev.id]);
    await setRsvp(c.id, ev.id, null);
    expect((await getEvent(ev.id, me.id))!.going).toBe(2); // spots left has to be right
  });
});

describe("usual spots and saved places", () => {
  beforeEach(freshDB);

  it("counts your own past nights, survives the clean-up, and is only yours", async () => {
    const [a, b] = [await person("ann"), await person("bo")];
    const [x, y] = await places(2);
    await past(a, x.id, 9); await past(a, x.id, 4); await past(a, x.id, 1); await past(a, y.id, 4);
    await setGoing(a.id, { activityId: y.id, night: today }); // a plan that hasn't happened doesn't count, and this runs the clean-up
    expect((await (await db()).query("select night from night_plans where user_id = $1", [a.id])).length).toBe(2);
    expect(await usualSpots(a.id, today)).toEqual([{ activityId: x.id, times: 3 }]);
    await purgePast(await db());
    expect(await usualSpots(a.id, today)).toEqual([{ activityId: x.id, times: 3 }]);
    expect(await usualSpots(b.id, today)).toEqual([]);
    const s = await savedPlaces(a.id, "london");
    expect(s.usual.map((p) => [p.activityId, p.times])).toEqual([[x.id, 3]]);
    expect(JSON.stringify(await exportMyData(a.id))).toContain("usualSpots");
    // Removing it wipes the count, and it stays off.
    expect(await forgetSpot(a.id, x.id)).toBe(true);
    await past(a, x.id, 6, "again1"); await past(a, x.id, 7, "again2");
    expect(await usualSpots(a.id, today)).toEqual([]);
    await purgePast(await db());
    expect((await (await db()).query("select times from usual_spots where user_id = $1 and activity_id = $2", [a.id, x.id]))[0].times).toBe(0);
    await (await db()).query("delete from users where id = $1", [a.id]);
    expect(await (await db()).query("select * from usual_spots")).toEqual([]);
  });

  it("counts plans with friends, and the same night only once", async () => {
    const a = await person("ann");
    const [x] = await places(1);
    const d = await db();
    for (const [i, ago] of [3, 10].entries()) {
      await d.query("insert into group_plans (id, owner_id, activity_id, title, plan_date, invite_code) values ($1,$2,$3,'Out',$4,$1)", [`gp${i}`, a.id, x.id, addDays(today, -ago)]);
      await d.query("insert into plan_members (plan_id, user_id, status) values ($1,$2,$3)", [`gp${i}`, a.id, i ? "out" : "in"]);
    }
    await past(a, x.id, 3);
    expect(await usualSpots(a.id, today)).toEqual([]);
    await purgePast(d);
    expect(await usualSpots(a.id, today)).toEqual([]);
    await d.query("update plan_members set status = 'in'");
    expect(await usualSpots(a.id, today)).toEqual([{ activityId: x.id, times: 2 }]);
  });

  it("works before the database update", async () => {
    const a = await person("ann");
    const [x] = await places(1);
    const d = await db();
    await d.query("drop table usual_spots");
    await past(a, x.id, 5); await past(a, x.id, 6);
    expect(await usualSpots(a.id, today)).toEqual([{ activityId: x.id, times: 2 }]);
    await setGoing(a.id, { activityId: x.id, night: today });
    expect(await usualSpots(a.id, today)).toEqual([]);
    expect(await forgetSpot(a.id, x.id)).toBe(false);
    await exportMyData(a.id);
  });

  it("lists saves that are places, with friends who are going first", async () => {
    const [a, b] = [await person("ann"), await person("bo")];
    await befriend(a, b);
    const [x, y] = await places(2);
    const [idea] = await (await db()).query("select id from activities where id like 'idea\\_%' and address is null and lat is null limit 1");
    for (const id of [x.id, y.id, idea.id]) await saveToBoard(a.id, id, "want_to_try");
    await setGoing(b.id, { activityId: x.id, night: today });
    const s = await savedPlaces(a.id, "london");
    expect(s.places.map((p) => p.activityId)).toEqual([x.id, y.id]);
    expect(s.places[0].going.people.map((p) => p.profile.username)).toEqual([b.username]);
    expect((await savedIds(a.id)).length).toBe(3);
    expect(await savedIds(b.id)).toEqual([x.id]); // going somewhere puts it on your board
  });
});
