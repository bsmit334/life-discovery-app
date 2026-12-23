import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { fitText, shortName } from "@/lib/shortName";
import { cleanStyle } from "@/lib/boardTheme";
import { signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { createBoard, inviteOptions } from "@/lib/boards";
import { listNotifications } from "@/lib/notifications";

describe("short names on tiles", () => {
  it("stops where the phrase does, never with dots", () => {
    const want: Record<string, string> = {
      "Old Squat PR for a few years ago": "Old Squat PR",
      "Backcountry canoe trips": "Backcountry canoe trips",
      "Everything I want to try, plan and remember": "Everything I want to try",
      "Thrift flip: alter and upcycle your finds": "Thrift flip",
      "No-gym home workout (20 minutes)": "No-gym home workout",
      "Tech help for seniors and their families": "Tech help for seniors",
      "Sunset at the pier!! #summer #lake #friends": "Sunset at the pier!!",
      "Buy and sell retro video games and consoles": "Buy and sell retro video",
    };
    for (const [from, to] of Object.entries(want)) expect(shortName(from), from).toBe(to);
    for (const t of ["Supercalifragilisticexpialidociousness", "a the of and my your this that these those", "One two three four five six seven eight nine ten", "🏔️ hiking the west coast trail together with everyone I know"]) {
      const s = shortName(t);
      expect(s.length).toBeGreaterThan(0);
      expect(s).not.toMatch(/…|\.\.\./);
      expect(t.startsWith(s)).toBe(true);
    }
  });
  it("makes letters smaller instead of cutting a step off", () => {
    expect(fitText("Break in", 80, 44, 12.5, 7)).toBe(12.5);
    const s = fitText("Become a Mergers & acquisitions analyst", 80, 44, 12.5, 7);
    expect(s).toBeGreaterThan(7);
    expect(s).toBeLessThan(12.5);
  });
  it("keeps the names you type, tidied and bounded", () => {
    const s = cleanStyle({ labels: { brd_1: "  Squat   PR ", brd_2: "", "bad id!": "x", brd_3: "y".repeat(90), brd_4: 7 } });
    expect(s.labels).toEqual({ brd_1: "Squat PR", brd_3: "y".repeat(40) });
    expect(cleanStyle({ theme: "paper" }, s).labels).toEqual(s.labels);
  });
});

describe("friends picked while making a board", () => {
  beforeEach(freshDB);
  it("adds friends, tells them, and leaves out anyone who isn't one", async () => {
    const [ann, bo, cy] = await Promise.all(["ann", "bo", "cy"].map(async (n) => (await signup({ email: `${n}@test.dev`, name: n, password: "test-pass-123" })) as { id: string; username: string }));
    await setFollow(ann.id, bo.username, true); await setFollow(bo.id, ann.username, true);
    await setFollow(ann.id, cy.username, true);
    expect((await inviteOptions(ann.id, null)).map((x) => x.id)).toEqual([bo.id]);
    const b = await createBoard(ann.id, { name: "Family", scratch: true, theme: "paper", friends: [bo.id, bo.id, cy.id, "nobody", 4] });
    expect(b.editors.map((x) => x.id)).toEqual([bo.id]);
    expect(b.visibility).toBe("private");
    expect(JSON.stringify(await listNotifications(bo.id))).toContain("Family");
    expect(JSON.stringify(await listNotifications(cy.id))).not.toContain("Family");
  });
});
