import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { createGroup } from "@/lib/groupChats";
import { listNotifications } from "@/lib/notifications";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addYearGoals, answerYearInvite, bringMyList, changeYearBoard, changeYearGoal, cheerYearGoal, createYearBoard, deleteYearBoard, getYearBoard, inviteToYear, joinYearBoard, leaveYearBoard, logYearGoal, myYear, removeYearGoal, removeYearLog, yearLogs, yearNotice, yearPreview } from "@/lib/yearBoards";
import { goalIn, goalLine, paceLine, progress, targetIn, yearLine, type YearGoal } from "@/lib/yearBoardKinds";
import { cityToday } from "@/lib/dates";

const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};
const friends = async (a: string, b: string) => { await setFollow(a, names[b], true); await setFollow(b, names[a], true); };
const tokenOf = async (user: string, id: string) => (await getYearBoard(user, id)).link!.match(/join\/(\w+)/)![1];
const news = async (id: string) => (await listNotifications(id)).items.filter((n) => n.kind === "year_news" || n.kind === "year_invite").map((n) => n.title);
const refused = (p: Promise<unknown>, status: number) => expect(p).rejects.toMatchObject({ status });

describe("words on a 2027 board", () => {
  it("knows a number to reach from any other number", () => {
    expect(targetIn("Read 12 books")).toBe(12);
    expect(targetIn("Try 10 new restaurants")).toBe(10);
    for (const t of ["Run a 5K", "Run 10 km", "Wake up at 6 every day", "Lose 10 pounds", "Save 5000 dollars", "Visit 1 museum", "Turn 30", "Meditate 10 minutes a day", "Learn to skate"]) expect(targetIn(t), t).toBeUndefined();
  });
  it("reads how to track a goal from its words", () => {
    expect(goalIn("Read 12 books this year")).toEqual({ kind: "total", target: 12, unit: "books" });
    expect(goalIn("Try 10 new restaurants")).toEqual({ kind: "total", target: 10, unit: "new restaurants" });
    expect(goalIn("Go to the gym 3 times a week")).toEqual({ kind: "week", target: 3 });
    expect(goalIn("Call home once a week")).toEqual({ kind: "week", target: 1 });
    expect(goalIn("Save $5,000 for a trip")).toEqual({ kind: "total", target: 5000, unit: "$" });
    expect(goalIn("Pay off $8k")).toEqual({ kind: "total", target: 8000, unit: "$" });
    expect(goalIn("Run 500 km")).toEqual({ kind: "total", target: 500, unit: "km" });
    for (const t of ["Run a 5K", "Run 10 km", "Learn to skate", "Read 2 books a month", "Drink 8 glasses of water every day", "Take a $50 pottery class", "Lose 10 pounds"]) expect(goalIn(t), t).toBeUndefined();
  });
  it("says what this month needs, and never that someone is behind", () => {
    const g: YearGoal = { id: "g", userId: "u", together: false, title: "Read 12 books", kind: "total", target: 12, unit: "books", count: 0, onlyMe: false, since: "2026-12-26", week: 0, cheers: [] };
    expect(paceLine(g, "2026-12-28")).toBe("");
    expect(paceLine(g, "2027-01-01")).toBe("1 more by the end of January keeps you on track");
    expect(paceLine({ ...g, count: 1 }, "2027-01-31")).toBe("On track");
    expect(paceLine({ ...g, count: 1 }, "2027-06-10")).toBe("5 more by the end of June keeps you on track");
    expect(paceLine({ ...g, byDay: "2027-06-15" }, "2027-06-10")).toBe("12 more by June 15 keeps you on track");
    expect(paceLine({ ...g, byDay: "2027-06-15" }, "2027-07-01")).toBe("By June 15");
    expect(paceLine({ ...g, unit: "$", target: 1200, count: 50 }, "2027-01-20")).toBe("$49 more by the end of January keeps you on track");
    expect(goalLine({ ...g, unit: "$", target: 1200, count: 50.5 })).toBe("$50.50 of $1,200");
    const lift = { ...g, kind: "reach" as const, start: 100, target: 200, count: 150, unit: "lb" };
    expect([goalLine(lift), progress(lift)]).toEqual(["Now 150 lb, going for 200 lb", 0.5]);
    expect(progress({ ...lift, start: 20, target: 10, count: 15 })).toBe(0.5);
  });
  it("counts down, then counts up", () => {
    expect(yearLine(0, 0, "2026-12-25")).toBe("Starts in 7 days");
    expect(yearLine(0, 1, "2026-12-31")).toBe("Starts tomorrow. 1 thing on it so far");
    expect(yearLine(2, 9, "2027-01-01")).toBe("2 of 9 done");
    expect(yearLine(0, 0, "2027-01-01", 2)).toBe("2 weekly goals on the go");
  });
});

describe("2027 boards with friends", () => {
  let ann: string, ben: string, cal: string, id: string;
  beforeEach(async () => {
    await freshDB();
    [ann, ben, cal] = [await join("ann"), await join("ben"), await join("cal")];
    await friends(ann, ben);
    id = (await createYearBoard(ann, { name: "The crew" })).id;
  });
  const both = async () => { await inviteToYear(ann, id, { people: [names[ben]] }); await answerYearInvite(ben, id, true); };

  it("shows a friend nothing until they say yes, and nobody else anything", async () => {
    await addYearGoals(ann, id, { goals: [{ title: "Read 12 books", target: 12 }] });
    expect((await inviteToYear(ann, id, { people: [names[ben]] })).invited).toEqual(["ben"]);
    expect((await myYear(ben)).invites).toMatchObject([{ id, name: "The crew", from: "Ann".toLowerCase() }]);
    expect(await news(ben)).toEqual(["ann invited you to The crew"]);
    await refused(getYearBoard(ben, id), 404);
    await refused(addYearGoals(ben, id, { goals: [{ title: "x" }] }), 404);
    await answerYearInvite(ben, id, true);
    expect((await getYearBoard(ben, id)).goals.map((g) => g.title)).toEqual(["Read 12 books"]);
    expect(await news(ann)).toEqual(["ben joined The crew"]);
    await refused(getYearBoard(cal, id), 404);
    await refused(answerYearInvite(cal, id, true), 404);
  });

  it("lets someone say no quietly", async () => {
    await inviteToYear(ann, id, { people: [names[ben]] });
    await answerYearInvite(ben, id, false);
    expect((await myYear(ben)).invites).toEqual([]);
    expect(await news(ann)).toEqual([]);
  });

  it("opens to anyone with the link, until it's turned off", async () => {
    const token = await tokenOf(ann, id);
    expect(await yearPreview(token, null)).toMatchObject({ name: "The crew", from: { name: "ann" }, joined: false });
    expect((await joinYearBoard(cal, token)).id).toBe(id);
    await joinYearBoard(cal, token);
    expect((await getYearBoard(ann, id)).people.map((p) => p.name)).toEqual(["ann", "cal"]);
    await refused(changeYearBoard(cal, id, { link: false }), 403);
    expect((await changeYearBoard(ann, id, { link: false })).link).toBeNull();
    await refused(joinYearBoard(ben, token), 404);
    await changeYearBoard(ann, id, { link: true });
    await refused(joinYearBoard(ben, token), 404);
    await joinYearBoard(ben, await tokenOf(ann, id));
  });

  it("sends the board to a group chat and to people who aren't friends yet", async () => {
    await friends(ann, cal);
    const chat = await createGroup(ann, { usernames: [names[ben], names[cal]], title: "Trivia" });
    const dee = await join("dee");
    const r = await inviteToYear(ann, id, { people: [names[dee], "nobody.here"], groups: [chat.chatId] });
    expect(r).toMatchObject({ groups: ["Trivia"], messaged: ["dee"], failed: ["@nobody.here wasn't found."] });
    const shares = await (await db()).query("select share from messages where share is not null");
    const share = shares.map((x) => (typeof x.share === "string" ? JSON.parse(x.share) : x.share));
    expect(share).toHaveLength(2);
    expect(share[0]).toMatchObject({ kind: "year", title: "The crew" });
    expect(share[0].url).toContain(`/2027/join/${await tokenOf(ann, id)}`);
    expect((await getYearBoard(ann, id)).people).toHaveLength(1);
  });

  it("counts, ticks off and tells friends once a day", async () => {
    await both();
    const mine = (await addYearGoals(ann, id, { goals: [{ title: "Try 3 cafes", target: 3 }, { title: "Skate" }, { title: "skate" }] })).board.goals;
    expect(mine.map((g) => g.title)).toEqual(["Try 3 cafes", "Skate"]);
    const [cafes, skate] = mine;
    const get = async (g: string) => (await getYearBoard(ann, id)).goals.find((x) => x.id === g)!;
    await logYearGoal(ann, cafes.id, { amount: 2 });
    expect((await get(cafes.id)).doneOn).toBeUndefined();
    await logYearGoal(ann, cafes.id, {});
    expect((await get(cafes.id)).doneOn).toBeTruthy();
    await changeYearGoal(ann, cafes.id, { done: false });
    expect(await get(cafes.id)).toMatchObject({ count: 3, doneOn: undefined });
    await changeYearGoal(ann, cafes.id, { target: 5 });
    expect((await get(cafes.id)).doneOn).toBeUndefined();
    await changeYearGoal(ann, cafes.id, { target: 2 });
    expect((await get(cafes.id)).doneOn).toBeTruthy();
    await changeYearGoal(ann, skate.id, { done: true });
    expect((await news(ben)).filter((t) => t.includes("finished"))).toEqual(["ann finished something on The crew"]);
    await refused(changeYearGoal(ben, skate.id, { done: false }), 403);
    await refused(removeYearGoal(ben, skate.id), 403);
    await refused(changeYearGoal(cal, skate.id, { done: false }), 404);
  });

  it("lets friends cheer, change it and take it back, but not cheer themselves", async () => {
    await both();
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Run a 5K" }] })).board.goals;
    await refused(cheerYearGoal(ann, g.id, "go"), 400);
    await refused(cheerYearGoal(ben, g.id, "nice legs"), 400);
    await refused(cheerYearGoal(cal, g.id, "go"), 404);
    await cheerYearGoal(ben, g.id, "go");
    expect((await cheerYearGoal(ben, g.id, "fire")).board.goals[0].cheers).toEqual([{ userId: ben, word: "fire" }]);
    expect((await news(ann)).filter((t) => t.includes("cheered"))).toHaveLength(1);
    expect((await cheerYearGoal(ben, g.id, null)).board.goals[0].cheers).toEqual([]);
  });

  it("shares the things to do together", async () => {
    await both();
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Rent a cottage" }], together: true })).board.goals;
    expect(g.cheers).toEqual([{ userId: ann, word: "in" }]);
    await cheerYearGoal(ben, g.id, "in");
    expect((await changeYearGoal(ben, g.id, { done: true })).board.goals[0].doneOn).toBeTruthy();
  });

  it("refuses abuse and lets hard goals through", async () => {
    await refused(addYearGoals(ann, id, { goals: [{ title: "you are a stupid bitch" }] }), 400);
    expect((await addYearGoals(ann, id, { goals: [{ title: "Go to therapy" }, { title: "Quit drinking" }] })).board.goals).toHaveLength(2);
  });

  it("keeps two people who blocked each other out of each other's sight", async () => {
    await both();
    await joinYearBoard(cal, await tokenOf(ann, id));
    await addYearGoals(cal, id, { goals: [{ title: "Bake bread" }] });
    const [g] = (await addYearGoals(ben, id, { goals: [{ title: "Learn chess" }] })).board.goals.filter((x) => x.userId === ben);
    await setBlock(ben, names[cal], true);
    const seen = await getYearBoard(cal, id);
    expect(seen.people.map((p) => p.name)).toEqual(["ann", "cal"]);
    expect(seen.goals.map((x) => x.title)).toEqual(["Bake bread"]);
    await refused(cheerYearGoal(cal, g.id, "go"), 404);
    const dee = await join("dee");
    await setBlock(ann, names[dee], true);
    await refused(joinYearBoard(dee, await tokenOf(ann, id)), 404);
  });

  it("goes on when the person who made it leaves or deletes their account", async () => {
    await both();
    await addYearGoals(ann, id, { goals: [{ title: "Mine" }] });
    await addYearGoals(ann, id, { goals: [{ title: "Ours" }], together: true });
    await leaveYearBoard(ann, id);
    await refused(getYearBoard(ann, id), 404);
    expect(await getYearBoard(ben, id)).toMatchObject({ ownerId: ben, goals: [{ title: "Ours", userId: ben }] });
    await joinYearBoard(cal, await tokenOf(ben, id));
    await deleteMyAccount(ben);
    expect(await getYearBoard(cal, id)).toMatchObject({ ownerId: cal, goals: [{ title: "Ours" }] });
    await refused(leaveYearBoard(ben, id), 404);
    await leaveYearBoard(cal, id);
    expect(await (await db()).query("select 1 from year_boards")).toEqual([]);
  });

  it("only lets the person who made it take people off, rename or delete", async () => {
    await both();
    await refused(leaveYearBoard(ben, id, ann), 403);
    await refused(changeYearBoard(ben, id, { name: "Mine now" }), 403);
    await refused(deleteYearBoard(ben, id), 403);
    await leaveYearBoard(ann, id, ben);
    await refused(getYearBoard(ben, id), 404);
    await deleteYearBoard(ann, id);
    await refused(getYearBoard(ann, id), 404);
  });

  it("copies a list to another board, checks in monthly, and exports", async () => {
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Read 12 books", target: 12 }] })).board.goals;
    await logYearGoal(ann, g.id, { amount: 5, note: "Finished the series" });
    const two = (await createYearBoard(ann, {})).id;
    expect((await bringMyList(ann, two, id)).board.goals).toMatchObject([{ title: "Read 12 books", target: 12, count: 0 }]);
    expect(await yearNotice(ann, "2027-02-10")).toBe(false);
    expect(await yearNotice(ann, "2027-02-01")).toBe(true);
    expect(await yearNotice(ann, "2027-02-02")).toBe(false);
    expect(await yearNotice(ben, "2027-02-01")).toBe(false);
    expect((await exportMyData(ann)).yearBoards).toMatchObject({ goals: [{ count: 5 }, { count: 0 }], progress: [{ amount: 5, note: "Finished the series" }] });
  });

  it("tracks a number to reach by its latest entry, whatever order they're added in", async () => {
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Bench press", kind: "reach", start: 95, target: 135, unit: "lb" }] })).board.goals;
    expect(g).toMatchObject({ count: 95, start: 95 });
    const now = async () => (await getYearBoard(ann, id)).goals[0];
    await logYearGoal(ann, g.id, { amount: 110 });
    await logYearGoal(ann, g.id, { amount: 100, day: "2026-12-02" });
    expect((await now()).count).toBe(110);
    await logYearGoal(ann, g.id, { amount: 135 });
    expect((await now()).doneOn).toBe(cityToday());
    const { logs } = await yearLogs(ann, g.id);
    expect(logs.map((l) => l.amount)).toEqual([135, 110, 100]);
    await removeYearLog(ann, g.id, logs[0].id);
    expect(await now()).toMatchObject({ count: 110, doneOn: undefined });
    await refused(removeYearLog(ann, g.id, logs[0].id), 404);
    // Down counts too, and changing how it's tracked works the count out again.
    await changeYearGoal(ann, g.id, { start: 120, target: 110 });
    expect((await now()).doneOn).toBeTruthy();
    await changeYearGoal(ann, g.id, { kind: "total", target: 500 });
    expect(await now()).toMatchObject({ kind: "total", count: 210, doneOn: undefined });
  });

  it("starts weekly goals over each Monday and never calls them finished", async () => {
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Gym 2 times a week", kind: "week", target: 2 }] })).board.goals;
    await logYearGoal(ann, g.id, { day: "2026-12-05" });
    expect((await getYearBoard(ann, id)).goals[0]).toMatchObject({ week: 0, count: 1 });
    expect((await myYear(ann)).quick.map((x) => x.title)).toEqual(["Gym 2 times a week"]);
    const b = (await logYearGoal(ann, g.id, { amount: 3 })).board;
    expect(b.goals[0]).toMatchObject({ week: 3, count: 4, doneOn: undefined });
    expect((await myYear(ann)).boards[0]).toMatchObject({ total: 0, weekly: 1 });
    await refused(logYearGoal(ann, g.id, { amount: 1.5 }), 400);
  });

  it("refuses progress that makes no sense", async () => {
    const [n, plain] = (await addYearGoals(ann, id, { goals: [{ title: "Read 12 books", target: 12, unit: "books" }, { title: "Skate" }] })).board.goals;
    for (const bad of [{ amount: 0 }, { amount: -2 }, { amount: "lots" }, { day: "2030-01-01" }, { day: "2026-02-31" }, { day: "2025-01-01" }]) await refused(logYearGoal(ann, n.id, bad), 400);
    await refused(logYearGoal(ann, plain.id, {}), 400);
    for (const bad of [{ kind: "week", target: 0 }, { kind: "week", target: 2.5 }, { kind: "reach", target: 5 }, { kind: "reach", target: 5, start: 5 }, { kind: "total" }, { kind: "total", target: -4 }, { byDay: "2028-01-01" }]) await refused(addYearGoals(ann, id, { goals: [{ title: "x", ...bad }] }), 400);
  });

  it("keeps a private goal, and notes on your own goals, from friends", async () => {
    await both();
    await inviteToYear(ann, id, { people: [names[ben]] }).catch(() => {});
    const goals = (await addYearGoals(ann, id, { goals: [{ title: "Quit smoking", onlyMe: true }, { title: "Read 3 books", target: 3 }] })).board.goals;
    const [quit, read] = goals;
    await logYearGoal(ann, read.id, { note: "Loved it" });
    const seen = await getYearBoard(ben, id);
    expect(seen.goals).toMatchObject([{ title: "Read 3 books", count: 1 }]);
    expect(JSON.stringify(seen)).not.toContain("Loved it");
    await refused(yearLogs(ben, read.id), 404);
    await refused(logYearGoal(ben, read.id, {}), 403);
    await refused(cheerYearGoal(ben, quit.id, "go"), 404);
    await refused(changeYearGoal(ben, quit.id, { done: true }), 404);
    expect((await myYear(ben)).boards[0].total).toBe(1);
    expect((await yearPreview(await tokenOf(ann, id), null))!.goals).toBe(1);
    await changeYearGoal(ann, quit.id, { done: true });
    expect((await news(ben)).filter((t) => t.includes("finished"))).toEqual([]);
  });

  it("adds up progress from everyone on something to do together, and keeps it when one of them leaves", async () => {
    await both();
    const [g] = (await addYearGoals(ann, id, { goals: [{ title: "Hike 5 trails", target: 5, onlyMe: true }], together: true })).board.goals;
    expect(g.onlyMe).toBe(false);
    await logYearGoal(ann, g.id, {});
    await logYearGoal(ben, g.id, { amount: 2, note: "Rattlesnake Point" });
    expect((await yearLogs(ann, g.id)).logs.map((l) => l.note).sort()).toEqual(["", "Rattlesnake Point"]);
    await leaveYearBoard(ben, id);
    expect((await yearLogs(ann, g.id)).logs).toHaveLength(1);
    expect((await logYearGoal(ann, g.id, {})).board.goals[0].count).toBe(4);
  });

  it("stays hidden until the database has it", async () => {
    const d = await db();
    for (const t of ["year_logs", "year_cheers", "year_goals", "year_people", "year_boards"]) await d.query(`drop table ${t}`);
    expect(await myYear(ann)).toEqual({ available: false, boards: [], invites: [], quick: [] });
    await refused(createYearBoard(ann, {}), 503);
    expect(await yearPreview("a".repeat(18), null)).toBeNull();
    expect(await yearNotice(ann, "2027-02-01")).toBe(false);
    await deleteMyAccount(ann);
  });
});
