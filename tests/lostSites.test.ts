import { afterEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { rememberLost, workingLink } from "@/lib/deadSites";
import { REAL_GAMING } from "@/lib/lostSites";
import { activitiesByIds } from "@/lib/services";
import { forgetPhotoCache } from "@/lib/sitephoto";
import { freshDB } from "./helpers";

afterEach(() => rememberLost([], []));

it("leaves out links the background check found gone or taken over", async () => {
  await freshDB();
  const d = await db();
  const rows = await d.query("select id, website from activities where status = 'published' and id like 'eat_%' and website like 'http%' order by id limit 60");
  const [gone, taken, fine] = rows.filter((r) => workingLink(r.website as string) === r.website);
  for (const [r, status] of [[gone, "gone"], [taken, "taken"], [fine, "empty"]] as const)
    await d.query("insert into site_photos (activity_id, status) values ($1,$2) on conflict (activity_id) do update set status = $2", [r.id, status]);
  forgetPhotoCache();
  const shown = await activitiesByIds([gone.id, taken.id, fine.id] as string[]);
  expect(shown.get(gone.id as string)!.website).toBeUndefined();
  expect(shown.get(taken.id as string)!.bookingUrl).toBeUndefined();
  expect(shown.get(fine.id as string)!.website).toBe(fine.website);
});

it("only drops the page that was taken, not every page on a shared site", () => {
  rememberLost(["http://www.old-cafe.ca/menu"], ["https://shared.example.com/one"]);
  expect(workingLink("https://old-cafe.ca")).toBeUndefined();
  expect(workingLink("https://shared.example.com/one/")).toBeUndefined();
  expect(workingLink("https://shared.example.com/two")).toBe("https://shared.example.com/two");
});

it("keeps real gaming places", () => {
  for (const t of ["Casino Woodbine", "Delta Bingo", "Woodbine Racetrack"]) expect(REAL_GAMING.test(t)).toBe(true);
  expect(REAL_GAMING.test("Makkah Restaurant")).toBe(false);
});
