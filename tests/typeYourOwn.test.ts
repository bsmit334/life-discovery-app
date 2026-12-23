import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addressLine, cleanPlace, placeLine, placeMap, unitLabel } from "@/lib/place";
import { addCustomBoardItem, addReflection, deleteBoardItem, deleteReflection, exportMyData, listBoard, listReflections, restoreBoardItem, signup, updateBoardItem, updateReflection } from "@/lib/services";
import { addCommunityItem, additionToEdit, updateOwnAddition } from "@/lib/community";
import { createEvent, getEvent, setRsvp, todayInLondon, updateOwnEvent } from "@/lib/cityEvents";
import { createWatchParty } from "@/lib/watch";
import { saysWhere } from "@/lib/watchKinds";
import { planHome } from "@/lib/planHome";
import { addDays, cityToday } from "@/lib/dates";

const join = (name: string) => signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "test-pass-1" });
const PLACE = { name: "Jo's apartment", address: "123 King St", unit: "4B" };

describe("places people type", () => {
  it("reads units the way people write them", () => {
    expect(unitLabel("4B")).toBe("Unit 4B");
    expect(unitLabel("#1204")).toBe("Unit 1204");
    expect(unitLabel("Apt 12")).toBe("Apt 12");
    expect(unitLabel("2nd floor")).toBe("2nd floor");
    expect(addressLine({ address: "123 King St", unit: "" })).toBe("123 King St");
    expect(placeLine(PLACE)).toBe("Jo's apartment, 123 King St, Unit 4B");
  });
  it("keeps anything with a name or an address, and nothing else", () => {
    expect(cleanPlace({ name: " ", address: "", unit: "4" })).toBeNull();
    expect(cleanPlace("nope")).toBeNull();
    expect(cleanPlace({ name: "The  cabin", extra: 1, activityId: "a b" })).toEqual({ name: "The cabin", address: "", unit: "" });
    expect(decodeURIComponent(placeMap(PLACE, "London, ON"))).toContain("123 King St, London, ON");
    expect(placeMap(PLACE)).not.toContain("4B");
  });
});

describe("Life Board saves", () => {
  beforeEach(freshDB);
  it("carries your own place, date and link, and can be renamed or cleared", async () => {
    const a = await join("Alice"), b = await join("Bob");
    const date = addDays(cityToday(), 3);
    const made = await addCustomBoardItem(a.id, { title: "Board games", place: PLACE, planDate: date, links: ["example.com/games", "javascript:alert(1)"] });
    const [saved] = await listBoard(a.id);
    expect(saved).toMatchObject({ id: made.id, place: PLACE, planDate: date, state: "planning", links: ["https://example.com/games"] });
    expect((await exportMyData(a.id)).board[0].place).toEqual(PLACE);
    await expect(updateBoardItem(b.id, made.id, { place: { name: "x" } })).rejects.toThrow(/not found/i);
    expect((await updateBoardItem(a.id, made.id, { title: "Game night" })).place).toEqual(PLACE);
    await updateBoardItem(a.id, made.id, { place: null, planDate: "" });
    const [after] = await listBoard(a.id);
    expect(after.title).toBe("Game night");
    expect(after.place).toBeUndefined();
    expect(after.planDate).toBeUndefined();
  });
  it("puts a removed save back as it was, for its owner only", async () => {
    const a = await join("Alice"), b = await join("Bob");
    await addCustomBoardItem(a.id, { title: "Board games", place: PLACE, notes: "bring dice" });
    const [before] = await listBoard(a.id);
    await expect(restoreBoardItem(b.id, before)).rejects.toThrow(/not found/i);
    await deleteBoardItem(a.id, before.id);
    expect(await listBoard(a.id)).toHaveLength(0);
    await restoreBoardItem(a.id, { ...before, activityId: "gone" });
    expect(await listBoard(a.id)).toEqual([before]);
    await expect(restoreBoardItem(a.id, { id: "../x" })).rejects.toThrow();
  });
  it("still adds the idea before the database update has run", async () => {
    const a = await join("Alice");
    await (await db()).query("alter table board_items drop column place");
    expect((await addCustomBoardItem(a.id, { title: "Board games", place: PLACE })).title).toBe("Board games");
    expect(await listBoard(a.id)).toHaveLength(1);
  });
});

describe("Journey entries", () => {
  beforeEach(freshDB);
  it("logs something from an earlier day, edits it and deletes it", async () => {
    const a = await join("Alice"), b = await join("Bob");
    const day = addDays(cityToday(), -20);
    const { reflection, title } = await addReflection(a.id, { enjoyment: 4, wouldDoAgain: true, text: "Loud", title: "Dinner: at Mo's", date: day });
    expect(title).toBe("Dinner - at Mo's");
    expect(reflection.text).toBe("Dinner - at Mo's: Loud");
    expect(cityToday(new Date(reflection.createdAt))).toBe(day);
    await expect(addReflection(a.id, { enjoyment: 4, wouldDoAgain: true, text: "", date: addDays(cityToday(), 1) })).rejects.toThrow(/already happened/);
    await expect(updateReflection(b.id, reflection.id, { enjoyment: 1 })).rejects.toThrow(/not found/i);
    await updateReflection(a.id, reflection.id, { enjoyment: 5, text: "Great", title: "Dinner", date: day });
    expect((await listReflections(a.id))[0]).toMatchObject({ enjoyment: 5, text: "Dinner: Great", createdAt: reflection.createdAt });
    await expect(deleteReflection(b.id, reflection.id)).rejects.toThrow(/not found/i);
    await deleteReflection(a.id, reflection.id);
    expect(await listReflections(a.id)).toHaveLength(0);
  });
});

describe("things members post", () => {
  beforeEach(freshDB);
  it("edits your own event, keeps others out and tells people who are going", async () => {
    const a = await join("Alice"), b = await join("Bob");
    const startsOn = addDays(todayInLondon(), 5);
    const e = await createEvent(a.id, { title: "Zine night", startsOn, venue: "The studio", address: "12 Dundas St", unit: "3", timeText: "7 pm" });
    expect(e.address).toBe("12 Dundas St, Unit 3");
    await setRsvp(b.id, e.id, "going");
    const same = { title: "Zine night", startsOn, venue: "The studio", address: e.address, timeText: "7 pm" };
    await expect(updateOwnEvent(b.id, e.id, same)).rejects.toThrow(/not found/i);
    const notes = async () => (await db()).query("select title from notifications where user_id = $1 and kind = 'schedule_change'", [b.id]);
    await updateOwnEvent(a.id, e.id, { ...same, summary: "Bring paper" });
    expect(await notes()).toHaveLength(0);
    await updateOwnEvent(a.id, e.id, { ...same, timeText: "8 pm" });
    expect((await notes()).map((n) => n.title)).toEqual(["New time: Zine night"]);
    expect(await getEvent(e.id, b.id)).toMatchObject({ timeText: "8 pm", submittedBy: a.id });
    await expect(updateOwnEvent(a.id, e.id, { ...same, startsOn: addDays(todayInLondon(), -2) })).rejects.toThrow(/passed/);
  });
  it("adds a kind of our own and edits a place without tripping over its own name", async () => {
    const a = await join("Alice"), b = await join("Bob");
    const x = await addCommunityItem(a.id, { kind: "place", title: "Solder Shed", summary: "A makerspace with benches you can book.", address: "9 Elm St", unit: "Suite 2", ownKind: "Makerspace" }, "london");
    expect(x.address).toBe("9 Elm St, Suite 2");
    expect(x.tags).toContain("makerspace");
    await expect(additionToEdit(b.id, x.id)).rejects.toThrow(/not found/i);
    const form = await additionToEdit(a.id, x.id);
    const y = await updateOwnAddition(a.id, x.id, { ...form, summary: "A makerspace with laser cutters and benches." });
    expect(y).toMatchObject({ id: x.id, title: "Solder Shed", address: "9 Elm St, Suite 2" });
    expect(y.summary).toMatch(/laser/);
    await expect(updateOwnAddition(b.id, x.id, form)).rejects.toThrow(/not found/i);
  });
});

describe("watch parties anywhere", () => {
  beforeEach(freshDB);
  const base = () => ({ title: "The finale", dates: [addDays(cityToday(), 2)], arrive: 1140 });
  it("goes to a place of your own, shown on the invite", async () => {
    const a = await join("Alice");
    await expect(createWatchParty(a.id, { ...base(), place: "other" }, "london")).rejects.toThrow(/Where/);
    const p = await createWatchParty(a.id, { ...base(), place: "other", somewhere: { name: "Rec room", address: "55 Oak Ave", unit: "2" }, bring: "chips" }, "london");
    expect(p.note).toBe("At Rec room, 55 Oak Ave, Unit 2. Bring: chips.");
    expect(saysWhere(p.note)).toBe(true);
    expect(saysWhere("Kickoff 4:30 pm on Netflix. Bring: chips.")).toBe(false);
  });
  it("keeps a home's unit with the private address and out of the plan", async () => {
    const a = await join("Alice");
    const p = await createWatchParty(a.id, { ...base(), place: "home", address: "123 King St", unit: "4B" }, "london");
    expect((await planHome(p.id, a.id))?.address).toBe("123 King St, Unit 4B");
    expect(JSON.stringify(p)).not.toContain("King St");
  });
  it("puts a bar of your own in the vote", async () => {
    const a = await join("Alice");
    const p = await createWatchParty(a.id, { ...base(), place: "bar", own: "Dev's local" }, "london");
    const rows = await (await db()).query("select o.title from plan_options o join plan_stops s on s.id = o.stop_id where s.plan_id = $1", [p.id]);
    expect(rows.map((r) => r.title)).toContain("Dev's local");
  });
});
