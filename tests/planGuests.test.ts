import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { createPlan, getPlan } from "@/lib/friends";
import { createShareLink, getSharedPage, setShareActive, setShareLook } from "@/lib/growth";
import { answerAsGuest, answerAsMember, cleanGuestName, clearOldGuests, guestAnswer, listGuests, newGuestKey, removeGuest, withdrawFromInvite } from "@/lib/planGuests";
import { drawnLook, motifFor, planIcs, posterArt, startTime, stickerLines } from "@/lib/poster";
import { signup } from "@/lib/services";

describe("answering an invite without an account", () => {
  let ann: { id: string }, bo: { id: string }, planId: string, token: string;
  beforeEach(async () => {
    await freshDB();
    ann = await signup({ email: "ann@test.dev", name: "Ann", password: "a fine long one" });
    bo = await signup({ email: "bo@test.dev", name: "Bo", password: "a fine long one" });
    planId = (await createPlan(ann.id, { title: "First time climbing", planDate: "2030-01-05", timeText: "7 pm", note: "Shoes included" })).id;
    token = (await createShareLink(ann.id, "plan", planId)).token;
  });
  const page = async () => {
    const p = await getSharedPage(token);
    if (p?.kind !== "plan") throw new Error("expected a plan");
    return p;
  };

  it("counts, changes and takes back one answer per device, and tells the host once", async () => {
    const key = newGuestKey();
    await answerAsGuest(token, key, { name: "  Priya ", status: "in" });
    await answerAsGuest(token, key, { name: "Priya", status: "maybe" });
    await answerAsGuest(token, key, { name: "Priya", status: "in" });
    expect((await page()).goingCount).toBe(2);
    expect(await listGuests(planId, ann.id)).toMatchObject([{ name: "Priya", status: "in" }]);
    expect(await (await db()).query("select title from notifications where user_id = $1 and kind = 'plan_rsvp'", [ann.id])).toEqual([{ title: "Priya is in: First time climbing" }]);
    expect((await guestAnswer(planId, key)).answer).toEqual({ name: "Priya", status: "in" });
    expect((await guestAnswer(planId, newGuestKey())).answer).toBeNull();
    await withdrawFromInvite(token, key);
    expect(await listGuests(planId, ann.id)).toEqual([]);
    expect((await page()).goingCount).toBe(1);
  });

  it("keeps names away from the public page and from people outside the plan", async () => {
    await answerAsGuest(token, newGuestKey(), { name: "Priya", status: "in" });
    expect(JSON.stringify(await page())).not.toContain("Priya");
    expect(await listGuests(planId, bo.id)).toEqual([]);
  });

  it("stops when the link is off, the day has passed, or the host removed them", async () => {
    const key = newGuestKey();
    await answerAsGuest(token, key, { name: "Priya", status: "in" });
    const [g] = await listGuests(planId, ann.id);
    await expect(removeGuest(bo.id, planId, g.id)).rejects.toMatchObject({ status: 404 });
    expect(await removeGuest(ann.id, planId, g.id)).toEqual([]);
    expect((await page()).goingCount).toBe(1);
    await expect(answerAsGuest(token, key, { name: "Priya", status: "in" })).rejects.toMatchObject({ status: 403 });
    await withdrawFromInvite(token, key);
    await expect(answerAsGuest(token, key, { name: "Priya", status: "in" })).rejects.toMatchObject({ status: 403 });
    await (await db()).query("update group_plans set plan_date = '2020-01-01'");
    await expect(answerAsGuest(token, newGuestKey(), { name: "Sam", status: "in" })).rejects.toThrow(/already happened/);
    await setShareActive(ann.id, token, false);
    await expect(answerAsGuest(token, newGuestKey(), { name: "Sam", status: "in" })).rejects.toMatchObject({ status: 404 });
  });

  it("carries a guest's answer to their account without counting them twice", async () => {
    const key = newGuestKey();
    await answerAsGuest(token, key, { name: "Bo", status: "in" });
    await answerAsMember(bo.id, token, "in", key);
    expect((await page()).goingCount).toBe(2);
    expect((await getPlan(planId, bo.id))?.myStatus).toBe("in");
    expect(await listGuests(planId, ann.id)).toEqual([]);
  });

  it("deletes answers 30 days after the plan", async () => {
    await answerAsGuest(token, newGuestKey(), { name: "Priya", status: "in" });
    await clearOldGuests();
    expect(await listGuests(planId, ann.id)).toHaveLength(1);
    await (await db()).query("update group_plans set plan_date = current_date - 31");
    await clearOldGuests();
    expect(await listGuests(planId, ann.id)).toHaveLength(0);
  });

  it("lets only the person who shared pick the poster", async () => {
    expect((await page()).look).toBe("photo");
    await setShareLook(ann.id, token, "night");
    expect((await page()).look).toBe("night");
    await expect(setShareLook(bo.id, token, "lime")).rejects.toMatchObject({ status: 404 });
    await expect(setShareLook(ann.id, token, "<svg>")).rejects.toMatchObject({ status: 400 });
  });

  it("keeps old invites working before supabase/036 has run", async () => {
    const d = await db();
    await d.query("drop table plan_guests");
    await d.query("alter table share_links drop column look");
    expect((await page()).goingCount).toBe(1);
    expect(await guestAnswer(planId, newGuestKey())).toEqual({ available: false, answer: null });
    expect(await listGuests(planId, ann.id)).toEqual([]);
    await expect(answerAsGuest(token, newGuestKey(), { name: "Priya", status: "in" })).rejects.toMatchObject({ status: 503 });
    await expect(setShareLook(ann.id, token, "lime")).rejects.toMatchObject({ status: 503 });
    await clearOldGuests();
  });

  it("accepts real first names and refuses links, numbers and abuse", () => {
    for (const n of ["Priya", "Zoë", "Mary-Jane", "D'Arcy", "José L.", "李雷", "Anh Thư"]) expect(cleanGuestName(n)).toBe(n);
    for (const n of ["", "   ", "x".repeat(25), "visit spam.com", "519 555 1234", "<b>Al</b>", "@sam", "fuck you"]) expect(() => cleanGuestName(n), n).toThrow();
  });
});

describe("posters", () => {
  it("picks a drawing from the plan's words, name first", () => {
    expect(motifFor("Sushi and a movie")).toBe("plate");
    expect(motifFor("Hike the valley, then a cafe")).toBe("hills");
    expect(motifFor("Friday with the crew", ["hiking"])).toBe("hills");
    expect(motifFor("Bowling", ["food"])).toBe("ball");
    expect(motifFor("Something new")).toBe("sun");
    expect(drawnLook("photo", false)).toBe("forest");
    expect(decodeURIComponent(posterArt("night", "moon"))).toMatch(/^data:image\/svg\+xml,<svg .*<\/svg>$/);
  });
  it("reads the day and time for the sticker and calendar", () => {
    expect(stickerLines("2030-01-05", "7 pm")).toEqual({ top: "SAT", mid: "JAN 5", small: "7 pm" });
    expect(stickerLines(undefined, "sometime after work")).toEqual({ top: "DAY", mid: "TBD", small: undefined });
    expect([startTime("7 pm"), startTime("around 7:30pm"), startTime("12 am"), startTime("19:15"), startTime("7:30"), startTime("evening")]).toEqual(["19:00", "19:30", "00:00", "19:15", undefined, undefined]);
    const base = { id: "p1", title: "Tacos, then trivia", planDate: "2030-12-31", url: "https://x.test/s/abc" };
    const late = planIcs({ ...base, timeText: "11 pm", note: "Bring\ncash" });
    expect(late).toContain("DTSTART:20301231T230000\r\nDTEND:20310101T010000");
    expect(late).toContain("SUMMARY:Tacos\\, then trivia");
    expect(planIcs({ ...base, timeText: "" })).toContain("DTSTART;VALUE=DATE:20301231\r\nDTEND;VALUE=DATE:20310101");
  });
});
