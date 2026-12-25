import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { createGroup } from "@/lib/groupChats";
import { listNotifications } from "@/lib/notifications";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addYearGoals, answerYearInvite, bringMyList, changeYearBoard, changeYearGoal, cheerYearGoal, createYearBoard, deleteYearBoard, getYearBoard, inviteToYear, joinYearBoard, leaveYearBoard, myYear, removeYearGoal, yearNotice, yearPreview } from "@/lib/yearBoards";
import { targetIn, yearLine } from "@/lib/yearBoardKinds";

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
  it("counts down, then counts up", () => {
    expect(yearLine(0, 0, "2026-12-25")).toBe("Starts in 7 days");
    expect(yearLine(0, 1, "2026-12-31")).toBe("Starts tomorrow. 1 thing on it so far");
    expect(yearLine(2, 9, "2027-01-01")).toBe("2 of 9 done");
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
    await changeYearGoal(ann, cafes.id, { count: 2 });
    expect((await get(cafes.id)).doneOn).toBeUndefined();
    await changeYearGoal(ann, cafes.id, { count: 3 });
    expect((await get(cafes.id)).doneOn).toBeTruthy();
    await changeYearGoal(ann, cafes.id, { done: false });
    expect(await get(cafes.id)).toMatchObject({ count: 2, doneOn: undefined });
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
    await changeYearGoal(ann, g.id, { count: 5 });
    const two = (await createYearBoard(ann, {})).id;
    expect((await bringMyList(ann, two, id)).board.goals).toMatchObject([{ title: "Read 12 books", target: 12, count: 0 }]);
    expect(await yearNotice(ann, "2027-02-10")).toBe(false);
    expect(await yearNotice(ann, "2027-02-01")).toBe(true);
    expect(await yearNotice(ann, "2027-02-02")).toBe(false);
    expect(await yearNotice(ben, "2027-02-01")).toBe(false);
    expect((await exportMyData(ann)).yearBoards).toMatchObject({ goals: [{ count: 5 }, { count: 0 }] });
  });

  it("stays hidden until the database has it", async () => {
    const d = await db();
    for (const t of ["year_cheers", "year_goals", "year_people", "year_boards"]) await d.query(`drop table ${t}`);
    expect(await myYear(ann)).toEqual({ available: false, boards: [], invites: [] });
    await refused(createYearBoard(ann, {}), 503);
    expect(await yearPreview("a".repeat(18), null)).toBeNull();
    expect(await yearNotice(ann, "2027-02-01")).toBe(false);
    await deleteMyAccount(ann);
  });
});
