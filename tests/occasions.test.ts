import { describe, expect, it } from "vitest";
import { ANY_TIME, comingUp, detailsQuery, nextDate, OCCASIONS, occasionById, readAsk, readDetails, stopsFor } from "@/lib/occasions";
import { GAMES } from "@/lib/watch";

const TODAY = "2026-12-23"; // a Wednesday
const on = (id: string, today = TODAY) => nextDate(occasionById(id)!, today);

describe("when big days fall", () => {
  it("matches the 2027 calendar", () => {
    // Checked against canada-holidays.ca and nfl.com, Dec 23, 2026.
    expect(Object.fromEntries(OCCASIONS.filter((o) => o.on).map((o) => [o.id, on(o.id, "2026-12-26")]))).toEqual({
      "new-years-eve": "2026-12-31", "lunar-new-year": "2027-02-06", "super-bowl": "2027-02-14", "valentines-day": "2027-02-14", "family-day": "2027-02-15",
      "st-patricks-day": "2027-03-17", easter: "2027-03-28", "mothers-day": "2027-05-09", "victoria-day": "2027-05-24", "fathers-day": "2027-06-20",
      "canada-day": "2027-07-01", thanksgiving: "2027-10-11", halloween: "2027-10-31", christmas: "2027-12-25",
    });
  });
  it("works out moving days in other years", () => {
    expect(["2026-01-01", "2028-01-01", "2029-01-01"].map((d) => on("easter", d))).toEqual(["2026-04-05", "2028-04-16", "2029-04-01"]);
    expect(["2026-01-01", "2028-01-01"].map((d) => on("victoria-day", d))).toEqual(["2026-05-18", "2028-05-22"]);
    expect(on("thanksgiving", "2026-01-01")).toBe("2026-10-12");
  });
  it("agrees with the game on the Watch page, and never guesses an unannounced one", () => {
    expect(GAMES.find((g) => /super bowl/i.test(g.title))?.date).toBe(on("super-bowl"));
    expect(on("super-bowl", "2027-02-15")).toBeUndefined();
  });
  it("lists the soonest first, and keeps the day itself", () => {
    expect(comingUp(TODAY, 31)).toEqual([{ id: "christmas", date: "2026-12-25", days: 2 }, { id: "new-years-eve", date: "2026-12-31", days: 8 }]);
    expect(comingUp("2026-12-31", 0)[0].days).toBe(0);
  });
});

describe("reading what someone typed", () => {
  const ask = (q: string) => readAsk(q, TODAY);
  it.each([
    ["Birthday dinner for 8, she loves sushi", "birthday", { size: 8, likes: ["sushi"] }],
    ["Valentine's Day with my girlfriend under $100", "valentines-day", { who: "two", budget: "0-100", likes: [] }],
    ["super bowl with friends", "super-bowl", { who: "friends", likes: [] }],
    ["Thanksgiving", "thanksgiving", { likes: [] }],
    ["restaurant near Wortley for 6 people", "restaurant", { near: "Wortley", size: 6, likes: [] }],
    ["night out with friends this friday, live music", "night-out", { who: "friends", date: "2026-12-25", likes: ["live music"] }],
    ["Sarah's birthday, she's into pottery and ramen", "birthday", { likes: ["pottery", "ramen"] }],
    ["my mom's birthday on January 9, $30 to $60 each", "birthday", { who: "family", date: "2027-01-09", budget: "30-60", likes: [] }],
    ["something to do with the kids downtown", "day-out", { kids: true, who: "family", near: "downtown", likes: [] }],
    ["what should we do for new years eve", "new-years-eve", { likes: [] }],
    ["date night, no bars, bowling", "date", { dry: true, likes: ["bowling"] }],
    ["Italian", "day-out", { likes: ["italian"] }],
  ])("%s", (q, id, details) => {
    const got = ask(q);
    expect(got.id).toBe(id);
    expect(got.details).toMatchObject(details);
    expect(got.details.likes).toEqual(details.likes);
  });
  it("never turns a dislike or an odd date into a taste", () => {
    expect(ask("birthday, he hates karaoke, loves burgers").details.likes).toEqual(["burgers"]);
    expect(ask("birthday on Feb 31").details.date).toBeUndefined();
  });
  it("survives the page address", () => {
    const { details } = ask("Birthday dinner for 8 near Wortley under $50, she loves sushi, live music");
    expect(readDetails(new URLSearchParams(detailsQuery(details)))).toEqual(details);
    expect(readDetails(new URLSearchParams("who=everyone&size=-4&budget=lots&date=soon&likes=,,"))).toEqual({ likes: [] });
  });
});

it("leaves bars out for kids and for people who don't drink", () => {
  for (const o of OCCASIONS) for (const d of [{ likes: [], kids: true as const }, { likes: [], dry: true as const }]) {
    expect(stopsFor(o, d)).not.toContain("drinks");
    expect(stopsFor(o, d).length).toBeGreaterThan(0);
  }
  expect(ANY_TIME.length).toBe(6);
});
