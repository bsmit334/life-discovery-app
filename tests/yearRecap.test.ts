import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addReflection, listReflections, signup } from "@/lib/services";
import { addJourneyPhoto } from "@/lib/journey";
import { createUpload, writeLocal } from "@/lib/storage";
import { recapFor } from "@/lib/recap";
import { yearFor } from "@/lib/yearRecap";
import { MOMENT_KINDS, cleanYear, isFirst, onHome, recapYear, yearPages, type YearData, type YearMoment } from "@/lib/yearKinds";

const note = (id: string) => MOMENT_KINDS.find((k) => k.id === id)!.note;
const moment = (id: string, day: string, more: Partial<YearMoment> = {}): YearMoment => ({ id, from: "journey", title: `Thing ${id}`, day, first: true, place: false, night: false, trip: false, rating: 4, photos: [], ...more });

describe("the year recap", () => {
  beforeEach(freshDB);

  it("collects only your own year, and never dates, other years, future nights or notes", async () => {
    const a = await signup({ email: "ann@test.dev", name: "Ann Lee", password: "test-pass-1" });
    const b = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    const add = (title: string, kind: string, date: string) => addReflection(a.id, { title, text: note(kind), enjoyment: 5, wouldDoAgain: false, date });
    const climb = await addReflection(a.id, { title: "Climbing", text: "secret note", enjoyment: 5, wouldDoAgain: true, date: "2025-03-02" });
    await add("Karaoke", "night", "2025-05-02");
    await add("July 1", "memory", "2025-07-01");
    await add("Too old", "first", "2024-12-31");
    await addReflection(b.id, { title: "Not mine", text: "", enjoyment: 5, wouldDoAgain: false, date: "2025-03-02" });
    const t = await createUpload(a.id, "image/jpeg", 10);
    await writeLocal(t.path, new Uint8Array([1, 2, 3]));
    await addJourneyPhoto(a.id, climb.reflection.id, t.path);
    const d = await db();
    const plan = async (id: string, day: string, title: string) => {
      await d.query("insert into group_plans (id, owner_id, title, plan_date, invite_code) values ($1,$2,$3,$4,$1)", [id, a.id, title, day]);
      for (const u of [a, b]) await d.query("insert into plan_members (plan_id, user_id, status) values ($1,$2,'in')", [id, u.id]);
    };
    await plan("g1", "2025-06-06", "Trivia");
    await plan("g2", "2025-06-07", "Want to go out, Bo?");
    await d.query("insert into date_asks (plan_id, ideas, status) values ('g2', '[]', 'yes')");
    const y = await yearFor(a.id, "Ann Lee", 2025);
    expect(y.name).toBe("Ann");
    expect(y.moments.map((m) => m.title).sort()).toEqual(["", "Climbing", "Karaoke", "Trivia"]);
    expect(y.friends).toBe(1);
    expect(JSON.stringify(y)).not.toContain("secret note");
    expect(y.moments.find((m) => m.title === "Climbing")).toMatchObject({ first: true, photos: [expect.stringContaining(t.path)] });
    expect(y.moments.find((m) => m.title === "Karaoke")).toMatchObject({ first: false, night: true });
    // The other places that count firsts agree.
    expect((await listReflections(a.id)).filter(isFirst).length).toBe(2);
    expect((await recapFor(a.id, "2025-07")).firsts).toBe(0);
    expect((await recapFor(a.id, "2025-03")).firsts).toBe(1);
    // A night still to come hasn't happened yet.
    const now = new Date().getFullYear();
    await plan("g3", `${now + 1}-06-06`, "Later");
    expect((await yearFor(a.id, "Ann", now + 1)).moments).toEqual([]);
  });

  it("makes only the pages there's something for, and leaves out what you leave out", () => {
    const d: YearData = { year: 2026, name: "Ann", friends: 2, moments: [moment("a", "2026-02-01", { photos: ["p1", "p2"] }), moment("b", "2026-03-01", { rating: 5 }), moment("c", "2026-07-01", { night: true, first: false, from: "going", rating: undefined })] };
    expect(yearPages({ ...d, moments: [] })).toEqual([]);
    expect(yearPages(d).map((p) => p.id)).toEqual(["cover", "numbers", "firsts", "nights", "months", "end"]);
    expect(yearPages(d).find((p) => p.id === "nights")).toMatchObject({ n: 1, friends: 2 });
    expect(yearPages(d, ["a", "c"]).map((p) => p.id)).toEqual(["cover", "numbers", "end"]);
    expect(JSON.stringify(yearPages(d, ["a"]))).not.toContain("p1");
    expect(yearPages(d, ["a", "b", "c"])).toEqual([]);
  });

  it("knows which year to look back on", () => {
    expect([recapYear("2026-12-25"), recapYear("2027-01-05"), recapYear("2027-06-05")]).toEqual([2026, 2026, null]);
    expect([onHome("2026-12-20"), onHome("2026-12-25"), onHome("2027-01-14"), onHome("2027-01-15")]).toEqual([false, true, true, false]);
    expect([cleanYear("2026", "2026-12-25"), cleanYear("2027", "2026-12-25"), cleanYear("x", "2026-12-25")]).toEqual([2026, null, null]);
  });
});
