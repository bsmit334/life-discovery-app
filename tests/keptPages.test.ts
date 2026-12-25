import { afterEach, describe, expect, it, vi } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { KEPT } from "../lib/keptPages";
import { caughtUp, hasChanged } from "../lib/ownChange";
import { call } from "../lib/client";

describe("pages kept in the browser for a while", () => {
  it("are exactly the ones on the list, so a change always lets go of them", () => {
    const pages = globSync("app/**/page.tsx").filter((f) => /unstable_dynamicStaleTime = \d+;/.test(readFileSync(f, "utf8")));
    expect(pages.map((f) => f.replace(/^app|\/page\.tsx$/g, "")).sort()).toEqual([...KEPT].sort());
  });
  it("no loading.tsx: it holds every finished page back a third of a second", () => {
    expect(globSync("app/**/loading.tsx")).toEqual([]);
  });
});

describe("knowing something changed", () => {
  afterEach(() => { vi.unstubAllGlobals(); caughtUp(); });
  const answer = () => vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
  it("saving counts, looking doesn't", async () => {
    answer();
    await call("/api/people?q=a", undefined, "GET");
    await call("/api/home/more", { skip: 1 });
    expect(hasChanged()).toBe(false);
    await call("/api/board", { activityId: "a" });
    expect(hasChanged()).toBe(true);
  });
  it("a save that lands after the next page was asked for still counts", async () => {
    let land!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => { land = r; })));
    const saving = call("/api/board", { activityId: "a" });
    expect(hasChanged()).toBe(true);
    caughtUp();
    land(new Response("{}", { status: 200 }));
    await saving;
    expect(hasChanged()).toBe(true);
  });
});
