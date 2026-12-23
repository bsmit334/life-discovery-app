import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { bigNights } from "@/lib/bigNights";
import { addDays, cityToday, goingNights, goingOut, placesGoing, setGoing } from "@/lib/going";
import { cleanMine } from "@/lib/mapMine";

type P = { id: string; username: string };
const person = async (n: string) => (await signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" })) as P;

describe("which nights you can pick", () => {
  it("offers two weeks, then big nights further out, once each", () => {
    const n = goingNights("2026-12-23");
    expect(n.slice(0, 2).map((x) => x.label)).toEqual(["Tonight", "Tomorrow"]);
    expect(n[13].date).toBe("2027-01-05");
    expect(n.find((x) => x.date === "2026-12-31")!.big).toBe("New Year's Eve");
    expect(n.find((x) => x.date === "2027-02-14")!.big).toBe("Super Bowl LXI");
    expect(n.map((x) => x.date)).toEqual([...new Set(n.map((x) => x.date))].sort());
    expect(bigNights("2026-12-23").find((b) => b.date === "2027-02-14")!.game).toMatch(/^6:30 p\.m\. on CTV/);
    expect(bigNights("2027-02-15").some((b) => b.date <= "2027-02-14")).toBe(false);
    expect(bigNights("2026-12-23").map((b) => b.name)).not.toContain("Bills at Broncos");
  });
  it("keeps junk out of the map's address", () => {
    expect([cleanMine("2027-02-14"), cleanMine("2027-99-99"), cleanMine("x"), cleanMine("saved")]).toEqual(["2027-02-14", "", "", "saved"]);
  });
});

describe("any day", () => {
  beforeEach(freshDB);
  it("takes a big night, refuses an ordinary far-off one, and shows only that day", async () => {
    const a = await person("ann");
    const [spot] = await (await db()).query("select id from activities where status = 'published' and address is not null and id like 'ldn\\_%' order by id limit 1");
    const today = cityToday();
    const far = goingNights(today).find((n) => n.big && n.date > addDays(today, 13));
    if (far) {
      await setGoing(a.id, { activityId: spot.id, night: far.date });
      expect((await placesGoing(a.id, [far.date], "london")).map((p) => p.id)).toEqual([spot.id]);
    }
    const plain = Array.from({ length: 30 }, (_, i) => addDays(today, 20 + i)).find((d) => !goingNights(today).some((n) => n.date === d))!;
    await expect(setGoing(a.id, { activityId: spot.id, night: plain })).rejects.toThrow(/big nights/);
    expect(await placesGoing(a.id, [today], "london")).toEqual([]);
  });

  it("puts people you follow before others sharing with everyone, and following alone shows nothing", async () => {
    const [me, star, stranger, shy] = [await person("me"), await person("star"), await person("stranger"), await person("shy")];
    const [spot] = await (await db()).query("select id from activities where status = 'published' and address is not null and id like 'ldn\\_%' order by id limit 1");
    const today = cityToday();
    await setFollow(me.id, star.username, true);
    await setFollow(me.id, shy.username, true); // doesn't follow back, and shares with friends only
    for (const [p, visibility] of [[stranger, "public"], [star, "public"], [shy, "friends"]] as const) await setGoing(p.id, { activityId: spot.id, night: today, visibility });
    const [s] = (await goingOut(me.id, [today], "london")).spots;
    expect(s.people.map((p) => p.username)).toEqual([star.username, stranger.username]);
    expect([s.followed, s.count]).toEqual([1, 2]);
    expect((await goingOut("guest", [today], "london")).spots.map((x) => [x.count, x.people.length])).toEqual([[3, 0]]);
  });
});
