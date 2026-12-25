import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { freshDB } from "./helpers";
import { track } from "@/lib/analytics";
import { db, resetConnection } from "@/lib/db";
import { allPublished, renewKept, signup } from "@/lib/services";
import { sitePhotoMap } from "@/lib/sitephoto";

// The first page after a quiet spell answers from memory, and the newer copy is there for the next one.
describe("after a quiet spell", () => {
  beforeAll(freshDB);

  it("keeping the server awake never reads listings by itself", async () => {
    const d = await db(), real = d.query;
    let big = 0;
    d.query = (async (s: string, p?: unknown[]) => { const r = await real(s, p); if (r.length > 100) big++; return r; }) as typeof d.query;
    await renewKept();
    d.query = real;
    expect(big).toBe(0);
  });

  afterAll(async () => { vi.useRealTimers(); await resetConnection(); });

  it("listings and photos don't make the page wait, then catch up", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const [list, photos] = [await allPublished("london"), await sitePhotoMap()];
    // Changed on another server: this one isn't told.
    const id = list.find((a) => a.website)!.id;
    const d = await db();
    await d.query("insert into /* quiet */ site_photos (activity_id, image, status, credit) values ($1, 'https://example.com/new.jpg', 'ok', 'Someone') on conflict (activity_id) do update set image = excluded.image, status = 'ok', credit = 'Someone'", [id]);
    vi.setSystemTime(Date.now() + 30 * 60_000);
    const real = d.query;
    let waiting = 0;
    d.query = (async (s: string, p?: unknown[]) => { waiting++; await new Promise((r) => setTimeout(r, 50)); return real(s, p); }) as typeof d.query;
    expect(await sitePhotoMap()).toBe(photos);
    expect((await allPublished("london"))[0]).toBe(list[0]);
    expect(waiting).toBeGreaterThan(0); // the newer copies are on their way
    d.query = real;
    await vi.waitFor(async () => expect((await allPublished("london"))[0]).not.toBe(list[0]), { timeout: 20_000 });
    expect((await sitePhotoMap()).get(id)).toBe("https://example.com/new.jpg");
    // Much older than that, and a page does wait for the real thing.
    vi.setSystemTime(Date.now() + 7 * 3600_000);
    const old = (await allPublished("london"))[0];
    vi.setSystemTime(Date.now() + 7 * 3600_000);
    expect((await allPublished("london"))[0]).not.toBe(old);
  }, 60_000);

  it("doesn't read thousands of listings again when nothing changed, and does when one did", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const d = await db(), real = d.query;
    let big = 0;
    d.query = (async (s: string, p?: unknown[]) => { const r = await real(s, p); if (r.length > 100) big++; return r; }) as typeof d.query;
    const settle = async () => { vi.setSystemTime(Date.now() + 5 * 60_000); const l = await allPublished("london"); await new Promise((r) => setTimeout(r, 1500)); return l; };
    await settle(); await settle();
    big = 0;
    const list = await settle();
    expect((await settle())[0]).toBe(list[0]);
    expect(big).toBe(0);
    // A photo was looked at again, and another place got one: still no reason to read every listing.
    await real("update /* quiet */ public.site_photos set fetched_at = now()");
    const place = list.filter((a) => a.website)[1].id;
    await real("insert into /* quiet */ public.site_photos (activity_id, image, status, credit) values ($1, 'https://example.com/found.jpg', 'ok', 'Someone') on conflict (activity_id) do update set image = excluded.image, status = 'ok', credit = 'Someone'", [place]);
    let listings = 0;
    const before = d.query;
    d.query = (async (s: string, p?: unknown[]) => { if (/a\.\*, hashtext/.test(s)) listings++; return before(s, p); }) as typeof d.query;
    await settle(); await settle();
    expect((await allPublished("london")).find((a) => a.id === place)!.media.site?.image).toBe("https://example.com/found.jpg");
    expect(listings).toBe(0);
    // Changed by hand in the database, so no server is told.
    await real("update /* by hand */ public.activities set title = 'Changed by hand' where id = $1", [list[0].id]);
    await settle();
    expect((await allPublished("london")).find((a) => a.id === list[0].id)!.title).toBe("Changed by hand");
    d.query = real;
  }, 60_000);

  it("saves a screenful of seen cards in one trip", async () => {
    const u = await signup({ email: "quiet@test.dev", name: "Quinn", password: "test-pass-1" });
    const ids = (await allPublished("london")).slice(0, 20).map((a) => a.id);
    const d = await db(), real = d.query;
    let trips = 0;
    d.query = ((s: string, p?: unknown[]) => { trips++; return real(s, p); }) as typeof d.query;
    await track(u.id, ids.map((activityId, i) => ({ type: "impression" as const, activityId, slot: i % 2 ? "surprise" : undefined })));
    d.query = real;
    expect(trips).toBe(1);
    const rows = await d.query("select activity_id, slot, type from events where user_id = $1", [u.id]);
    expect(new Set(rows.map((r) => r.activity_id))).toEqual(new Set(ids));
    expect(rows.filter((r) => r.slot === "surprise")).toHaveLength(10);
    expect(rows.filter((r) => r.slot === null)).toHaveLength(10);
  });
});
