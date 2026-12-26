import { afterEach, expect, it, vi } from "vitest";
import { photoDay, type AlbumPhoto } from "@/lib/albums";
import { timeAgo } from "@/lib/client";
import { TODAY_SQL, cityToday } from "@/lib/dates";
import { db } from "@/lib/db";

process.env.DATA_DIR = "memory";
afterEach(() => vi.useRealTimers());

it("an evening in Ontario is still today, though the server is already on tomorrow", () => {
  vi.useFakeTimers({ now: new Date("2027-01-12T02:30:00Z") }); // 9:30 PM on the 11th
  expect(cityToday()).toBe("2027-01-11");
  expect(photoDay({ createdAt: "2026-12-26T02:30:00Z" } as AlbumPhoto)).toBe("2026-12-25");
  expect(timeAgo("2026-12-26T02:30:00Z")).toMatch(/25/);
});

it("the database agrees with the app about what day it is", async () => {
  const [r] = await (await db()).query(`select to_char(${TODAY_SQL}, 'YYYY-MM-DD') as day`);
  expect(r.day).toBe(cityToday());
});
