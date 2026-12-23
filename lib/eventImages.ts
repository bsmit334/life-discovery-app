// Real photos for What's on events. For an event with no photo of its own, we look at its
// own page (the ticket or venue page it links to) for the "link preview" image the site picked
// for sharing (og:image), and show it credited and linked back, the same way place pages do.
// Each page is checked at most once a month; pages without a photo fall back to the venue's
// photo or a matching stock photo (lib/eventPhoto.ts).
import { db } from "./db";
import { fetchPreviewImage, safeUrl, siteLabel, websitePhotosOn } from "./sitephoto";

const RECHECK_DAYS = 30;

/** Check up to `batch` upcoming events for a photo. Stops early when `budgetMs` runs out. */
export async function fillEventImages(batch = 40, budgetMs = 25_000): Promise<{ checked: number; found: number }> {
  if (!(await websitePhotosOn())) return { checked: 0, found: 0 };
  const started = Date.now();
  const d = await db();
  const todo = await d.query<{ id: string; url: string; title: string }>(
    `select id, url, title from city_events
     where status = 'published' and image_url is null and url is not null and url <> ''
       and coalesce(ends_on, starts_on) >= current_date
       and (image_checked_at is null or image_checked_at < now() - interval '${RECHECK_DAYS} days')
     order by starts_on limit $1`,
    [batch],
  );
  // Many listings share one page (a venue's events list): fetch each page once.
  const byUrl = new Map<string, Promise<string | null>>();
  /** A page that lists several different events has one picture for all of them, so it can't be about any one. */
  const forOneEvent = async (url: string): Promise<string | null> => {
    const [{ n }] = await d.query<{ n: number }>("select count(distinct lower(title))::int as n from city_events where url = $1 and status = 'published'", [url]);
    return n > 1 ? null : fetchPreviewImage(url).catch(() => null);
  };
  let checked = 0, found = 0, i = 0;
  const worker = async () => {
    while (i < todo.length && Date.now() - started < budgetMs) {
      const r = todo[i++];
      if (!safeUrl(r.url)) {
        await d.query("update city_events set image_checked_at = now() where id = $1", [r.id]);
        checked++;
        continue;
      }
      if (!byUrl.has(r.url)) byUrl.set(r.url, forOneEvent(r.url));
      let image = await byUrl.get(r.url)!;
      // The same picture on another event's page is the venue's own banner or this week's poster, not this event.
      if (image) {
        const [twin] = await d.query("select 1 from city_events where image_url = $1 and image_credit is not null and lower(title) <> lower($2) limit 1", [image, r.title]);
        if (twin) image = null;
      }
      await d.query("update city_events set image_url = coalesce($2, image_url), image_credit = $3, image_checked_at = now() where id = $1",
        [r.id, image, image ? siteLabel(r.url) : null]);
      checked++;
      if (image) found++;
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { checked, found };
}

let lastWarm = 0;
/** Quietly check a few more events in the background (at most every 5 minutes per server). */
export async function warmEventImages() {
  if (Date.now() - lastWarm < 5 * 60_000) return;
  lastWarm = Date.now();
  await fillEventImages(15, 15_000).catch(() => {});
}
