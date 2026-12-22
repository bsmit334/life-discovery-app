import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { allPublished, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { getPlan, inviteToPlan, respondToPlan } from "@/lib/friends";
import { createShareLink, getSharedPage } from "@/lib/growth";
import { listNotifications } from "@/lib/notifications";
import { addDays, cityToday } from "@/lib/going";
import { motifFor } from "@/lib/poster";
import { clearOldHomes, homesOn, planHome, saveHome, showHome } from "@/lib/planHome";
import { cinemasIn, createWatchParty, currentMovies, GAMES, MOVIES, sportsBarsIn, upcomingGames } from "@/lib/watch";
import { LEAGUES, movieTitle, partyTitle, startLine } from "@/lib/watchKinds";
import { addPiece, onMyBoard } from "@/lib/boardBlocks";
import { curatedEvents, seedCityEvents } from "@/lib/cityEvents";

const make = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" });
const befriend = async (a: { id: string; username: string }, b: { id: string; username: string }) => { await setFollow(a.id, b.username, true); await setFollow(b.id, a.username, true); };
const soon = () => addDays(cityToday(), 5);
const ADDRESS = "12 Secret Street, London";

describe("the list of games and movies", () => {
  it("has real dates, times and one id each", () => {
    for (const list of [GAMES, MOVIES]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      for (const x of list) expect(new Date(`${x.date}T12:00:00Z`).toISOString().slice(0, 10), x.id).toBe(x.date);
    }
    for (const g of GAMES) {
      expect(g.time, g.id).toMatch(/^$|^([01]\d|2[0-3]):[0-5]\d$/);
      expect([...LEAGUES.map((l) => l.id as string), "More"], g.id).toContain(g.league);
    }
    // One team can't play twice on one day.
    for (const t of ["Leafs", "Raptors"]) { const days = GAMES.filter((g) => g.league === t).map((g) => g.date); expect(new Set(days).size).toBe(days.length); }
  });
  it("drops games once they're over and movies once they've left cinemas", () => {
    const bills = GAMES.find((g) => g.title === "Bills at Broncos")!;
    expect(bills).toMatchObject({ date: "2026-12-25", time: "16:30", on: "Netflix" });
    expect(upcomingGames("2026-12-25", 17 * 60)).toContain(bills);
    expect(upcomingGames("2026-12-25", 20 * 60)).not.toContain(bills);
    expect(upcomingGames("2026-12-26", 0)).not.toContain(bills);
    expect(currentMovies("2027-01-20").some((m) => m.title === "Dune: Part Three")).toBe(true);
    expect(currentMovies("2027-03-01").some((m) => m.title === "Dune: Part Three")).toBe(false);
  });
  it("names and draws the party after what's on", () => {
    expect(startLine(GAMES.find((g) => g.title === "Bills at Broncos")!)).toBe("Kickoff 4:30 pm on Netflix");
    expect(startLine({ start: "Kickoff", time: "", on: "CTV, TSN, DAZN" })).toBe("Kickoff time not set yet on CTV, TSN or DAZN");
    expect(partyTitle("Canada vs Czechia (World Juniors)")).toBe("Canada vs Czechia watch party");
    expect(motifFor(partyTitle("World Juniors gold medal game"))).toBe("screen");
    expect(motifFor(movieTitle("Ice Age: Boiling Point"))).toBe("film");
  });
  it("adds start times to games that were listed before we had them", async () => {
    await freshDB();
    const d = await db();
    await seedCityEvents(d);
    const e = curatedEvents().find((x) => x.title === "London Knights vs. Oshawa Generals")!;
    await d.query("update city_events set time_text = '' where id = $1", [e.id]);
    await seedCityEvents(d);
    expect(await d.query("select time_text from city_events where id = $1", [e.id])).toEqual([{ time_text: "7 pm" }]);
  });
});

describe("watch parties", () => {
  beforeEach(freshDB);

  it("at home: a plan with the kickoff, and an address only for the people the host picks", async () => {
    const [ann, bo, cy, di] = [await make("ann"), await make("bo"), await make("cy"), await make("di")];
    await befriend(ann, bo);
    await befriend(bo, di);
    const plan = await createWatchParty(ann.id, { title: "The finale", date: soon(), arrive: 18 * 60 + 30, bring: "wings", address: ADDRESS, detail: "Buzz 4", invite: [bo.username, cy.username] }, "london");
    expect(plan).toMatchObject({ title: "The finale watch party", planDate: soon(), timeText: "6:30 pm", note: "Bring: wings." });
    expect(plan.members.map((m) => m.username).sort()).toEqual([ann.username, bo.username].sort());

    // Invited by the host: sees it. Can't make it: doesn't.
    expect(await planHome(plan.id, bo.id)).toMatchObject({ added: true, address: ADDRESS, detail: "Buzz 4", others: [] });
    await respondToPlan(bo.id, plan.id, "out");
    expect((await planHome(plan.id, bo.id))!.address).toBeUndefined();
    await respondToPlan(bo.id, plan.id, "in");

    // From the link, or invited by a guest: waits for the host.
    const code = plan.inviteCode!;
    expect(await planHome(plan.id, cy.id)).toBeNull();
    await respondToPlan(cy.id, plan.id, "in", code);
    await inviteToPlan(bo.id, plan.id, [di.username]);
    for (const x of [cy, di]) {
      const h = (await planHome(plan.id, x.id))!;
      expect(h).toEqual({ available: true, host: false, added: true, others: [] });
    }
    expect((await planHome(plan.id, ann.id))!.others).toEqual([{ username: cy.username, name: "cy", shown: false }, { username: di.username, name: "di", shown: false }]);
    await expect(showHome(bo.id, plan.id, cy.username, true)).rejects.toMatchObject({ status: 404 });
    await expect(saveHome(cy.id, plan.id, { address: "Somewhere else" })).rejects.toMatchObject({ status: 404 });
    await showHome(ann.id, plan.id, cy.username, true);
    expect((await planHome(plan.id, cy.id))!.address).toBe(ADDRESS);
    expect((await planHome(plan.id, di.id))!.address).toBeUndefined();
    await showHome(ann.id, plan.id, cy.username, false);
    expect((await planHome(plan.id, cy.id))!.address).toBeUndefined();

    // Blocked later: gone.
    await (await db()).query("insert into user_blocks (blocker_id, blocked_id) values ($1,$2)", [ann.id, bo.id]);
    expect((await planHome(plan.id, bo.id))!.address).toBeUndefined();
  });

  it("never puts the address on the invite, in the plan or in an alert", async () => {
    const [ann, bo] = [await make("ann"), await make("bo")];
    await befriend(ann, bo);
    const plan = await createWatchParty(ann.id, { title: "The finale", date: soon(), address: ADDRESS, detail: "Buzz 4", invite: [bo.username] }, "london");
    const link = await createShareLink(ann.id, "plan", plan.id);
    for (const seen of [await getSharedPage(link.token), await getPlan(plan.id, bo.id), await getPlan(plan.id, ann.id), await listNotifications(bo.id), await exportMyData(bo.id)]) {
      expect(JSON.stringify(seen)).not.toMatch(/Secret Street|Buzz 4/);
    }
    expect(JSON.stringify(await exportMyData(ann.id))).toContain("Secret Street");
  });

  it("deletes addresses a week after, and when the host removes them", async () => {
    const ann = await make("ann");
    const plan = await createWatchParty(ann.id, { title: "The finale", date: soon(), address: ADDRESS }, "london");
    const d = await db();
    const left = async () => (await d.query("select 1 from plan_homes")).length;
    await d.query("update group_plans set plan_date = current_date - 5 where id = $1", [plan.id]);
    await clearOldHomes();
    expect(await left()).toBe(1);
    await d.query("update group_plans set plan_date = current_date - 9 where id = $1", [plan.id]);
    await clearOldHomes();
    expect(await left()).toBe(0);
    await saveHome(ann.id, plan.id, { address: ADDRESS });
    await saveHome(ann.id, plan.id, { address: "" });
    expect(await left()).toBe(0);
  });

  it("at a bar or the cinema: real places to vote on, and nights for a movie", async () => {
    const ann = await make("ann");
    for (const city of ["london", "toronto"] as const) {
      const known = new Set((await allPublished(city)).map((a) => a.id));
      const [bars, cinemas] = [await sportsBarsIn(city), await cinemasIn(city)];
      expect(bars.length, city).toBe(4);
      expect(cinemas.length, city).toBe(4);
      for (const r of [...bars, ...cinemas]) expect(known.has(r.id)).toBe(true);
    }
    const bar = await createWatchParty(ann.id, { title: "The big fight", date: soon(), place: "bar", arrive: 20 * 60, address: ADDRESS }, "london");
    expect(bar.night.stops).toMatchObject([{ kind: "drinks", timeText: "8 pm" }]);
    expect(bar.night.stops[0].options).toHaveLength(4);
    expect(bar.note).toContain("Call ahead");
    expect((await planHome(bar.id, ann.id))!.added).toBe(false);

    const movie = currentMovies().at(-1)!;
    const first = movie.date > cityToday() ? movie.date : cityToday();
    const film = await createWatchParty(ann.id, { movieId: movie.id, dates: [addDays(first, 1), first], arrive: 19 * 60 }, "london");
    expect(film.title).toBe(`${movie.title} movie night`);
    expect(film.night.nights.map((n) => n.date)).toEqual([first, addDays(first, 1)]);
    expect(film.night.stops[0].options.length).toBe(4);
    if (movie.date > cityToday()) await expect(createWatchParty(ann.id, { movieId: movie.id, dates: [cityToday()] }, "london")).rejects.toMatchObject({ status: 400 });
    for (const bad of [{}, { title: "x y" }, { title: "Old", date: "2020-01-01" }, { gameId: "nope" }, { title: "Two days", dates: [soon(), addDays(soon(), 1)] }, { title: "Home", date: soon(), address: "12" }]) {
      await expect(createWatchParty(ann.id, bad, "london"), JSON.stringify(bad)).rejects.toBeInstanceOf(Error);
    }
  });

  it("works before the database update, and knows what's on the Life Board", async () => {
    const ann = await make("ann");
    await (await db()).query("drop table plan_homes");
    expect(await homesOn()).toBe(false);
    const plan = await createWatchParty(ann.id, { title: "The finale", date: soon(), address: ADDRESS }, "london");
    expect(await planHome(plan.id, ann.id)).toEqual({ available: false, host: true, added: false, others: [] });
    await expect(saveHome(ann.id, plan.id, { address: ADDRESS })).rejects.toMatchObject({ status: 503 });
    await clearOldHomes();
    await exportMyData(ann.id);
    expect(await onMyBoard(ann.id, `/plan/${plan.id}`)).toBe(false);
    await addPiece(ann.id, { section: "watch parties", kind: "booking", data: { type: "event", title: plan.title, start: plan.planDate, link: `https://lively.test/plan/${plan.id}` } });
    expect(await onMyBoard(ann.id, `/plan/${plan.id}`)).toBe(true);
  });
});
