import { describe, expect, it } from "vitest";
import { mayReload, type Moment } from "@/components/newVersion";

const back: Moment = { away: 60_000, back: 300, touched: false, typed: false, path: "/board", open: false, playing: false };

describe("picking up a new version when the app is opened again", () => {
  it("loads it as somebody comes back to a page that's only for looking", () => {
    for (const path of ["/", "/home", "/board", "/discover", "/u/ann", "/activity/x"]) expect(mayReload({ ...back, path }), path).toBe(true);
  });
  it("waits whenever something could be lost or interrupted", () => {
    const no: Partial<Moment>[] = [{ away: 5_000 }, { back: 3_000 }, { touched: true }, { typed: true }, { open: true }, { playing: true }];
    for (const m of no) expect(mayReload({ ...back, ...m }), JSON.stringify(m)).toBe(false);
  });
  it("never reloads a page where something is being made", () => {
    for (const path of ["/new", "/messages", "/messages/abc", "/settings", "/plan/date", "/stories/new", "/helper"]) expect(mayReload({ ...back, path }), path).toBe(false);
  });
});
