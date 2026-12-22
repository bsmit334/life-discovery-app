// Promoting events: Lively partners, and the odd event hosted by Lively.
//
// Partner events: Lively advertises an organizer's event (a card show, a hockey game, a farmers
// market). An admin marks an existing What's on event as a partner event with the partner's name
// and an end date. It's always labelled "Lively partner", sits in a small partner row at the top
// of What's on (3 at most) and, on Home, only for people whose interests match it (the same rule
// as Featured placements). Partners get totals only: page opens, going, interested and shares.
//
// Hosted by Lively: an occasional event Lively runs itself, with an optional cap on spots.
// Both are ordinary city_events rows, so they also appear in What's on, the map and reminders.
import { CITIES, TORONTO_PREFIX, type CityId } from "./cities";
import { cleanUrl, getEvent, todayInLondon, upsertEvent, type CityEvent, type CityEventView } from "./cityEvents";
import { db, newId, now } from "./db";
import { AppError } from "./errors";
import { isBot, recordGrowth } from "./growth";
import { getPreferences } from "./services";
import { CATEGORIES, type Category } from "./types";

export const HOSTED_SOURCE = "lively";
export const PARTNER_ROW_MAX = 3;

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

const inCity = (id: string, city: CityId) => (city === "toronto") === id.startsWith(TORONTO_PREFIX);

// ---------- partner events ----------

/** Upcoming partner events in a city, soonest first. Empty before the migration. */
export async function partnerEvents(viewerId: string, city: CityId, limit = PARTNER_ROW_MAX): Promise<CityEventView[]> {
  try {
    const today = todayInLondon();
    const ids = (await (await db()).query(
      `select id from city_events where partner is not null and status = 'published' and coalesce(ends_on, starts_on) >= $1
         and (partner_until is null or partner_until >= $1) order by starts_on limit 40`,
      [today],
    )).map((r) => r.id as string).filter((id) => inCity(id, city));
    const out: CityEventView[] = [];
    for (const id of ids) {
      if (out.length >= limit) break;
      const e = await getEvent(id, viewerId);
      if (e?.partner) out.push(e);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Home: partner events only for people whose picks or learned taste match the event's category
 * (same rule as Featured placements). Guests and people with no match see none.
 */
export async function partnerEventsFor(viewerId: string, city: CityId, limit = 2): Promise<CityEventView[]> {
  if (viewerId === "guest") return [];
  const list = await partnerEvents(viewerId, city, 10);
  if (!list.length) return [];
  const prefs = await getPreferences(viewerId);
  const picks = new Set<string>(prefs.interests);
  const learned = prefs.learned ?? {};
  return list.filter((e) => picks.has(e.category) || (learned[`cat:${e.category}`] ?? 0) > 0).slice(0, limit);
}

export async function setPartner(adminId: string, eventId: string, input: { partner?: string | null; until?: string | null }) {
  await requireAdmin(adminId);
  const name = String(input.partner ?? "").trim().slice(0, 80);
  const until = input.until ? String(input.until) : null;
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new AppError(400, "Pick an end date for the promotion.");
  const d = await db();
  try {
    const rows = await d.query("update city_events set partner = $2, partner_until = $3, partner_paid = (partner_paid and $2::text is not null), updated_at = now() where id = $1 returning id", [eventId.trim(), name || null, name ? until : null]);
    if (!rows.length) throw new AppError(404, "No event with that id. Copy it from the event's address: /events/<id>.");
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (/column|relation/i.test((e as Error).message)) throw new AppError(503, "Partner events need a quick database update (supabase/018_growth.sql).");
    throw e;
  }
  return adminPromo(adminId);
}

/** Someone opened a partner event's page. Totals only, never robots. */
export async function recordPartnerView(e: Pick<CityEvent, "id" | "partner">, viewerId: string | null, userAgent: string | null) {
  if (!e.partner || isBot(userAgent)) return;
  await recordGrowth("partner_view", { userId: viewerId, target: `event:${e.id}` });
}

// ---------- hosted by Lively ----------

export interface HostedInput {
  title: string; summary?: string; startsOn: string; timeText?: string; venue: string; address?: string; url?: string;
  imageUrl?: string; capacity?: number | null; category?: string; activityId?: string; city?: string; priceText?: string;
}

const isDay = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export async function createHosted(adminId: string, input: HostedInput): Promise<CityEvent> {
  await requireAdmin(adminId);
  const title = String(input.title ?? "").trim().slice(0, 120);
  const venue = String(input.venue ?? "").trim().slice(0, 120);
  if (title.length < 3) throw new AppError(400, "Give it a title.");
  if (!venue) throw new AppError(400, "Where is it?");
  if (!isDay(input.startsOn)) throw new AppError(400, "Pick a date.");
  if (input.startsOn < todayInLondon()) throw new AppError(400, "That date has already passed.");
  const capacity = input.capacity == null || input.capacity === ("" as never) ? null : Math.round(Number(input.capacity));
  if (capacity !== null && !(capacity >= 2 && capacity <= 500)) throw new AppError(400, "Spots must be between 2 and 500, or left empty for no limit.");
  const city: CityId = input.city === "toronto" ? "toronto" : "london";
  const category = (CATEGORIES as readonly string[]).includes(input.category ?? "") ? (input.category as Category) : "community";
  const imageUrl = input.imageUrl ? cleanUrl(input.imageUrl) : undefined;
  if (imageUrl && !imageUrl.startsWith("https://")) throw new AppError(400, "Photo links must start with https://");
  const d = await db();
  let activityId: string | undefined;
  if (input.activityId) {
    const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId.trim()]);
    if (!a) throw new AppError(400, "That place or idea id wasn't found.");
    activityId = a.id;
  }
  const id = `${city === "toronto" ? TORONTO_PREFIX : ""}${newId("lv")}`;
  const e: CityEvent = {
    id, title, summary: String(input.summary ?? "").trim().slice(0, 2000), kind: "event", category, tags: ["hosted-by-lively"],
    startsOn: input.startsOn, timeText: String(input.timeText ?? "").trim().slice(0, 80), venue, address: String(input.address ?? "").trim().slice(0, 160) || undefined,
    url: input.url ? cleanUrl(input.url) : undefined, imageUrl, priceText: String(input.priceText ?? "").trim().slice(0, 60),
    source: "curated", sourceId: HOSTED_SOURCE, externalId: id, verification: `Hosted by Lively in ${CITIES[city].name}`, activityId, status: "published", createdAt: now(),
  };
  try {
    await d.transaction(async (tx) => {
      await upsertEvent(tx, e, false);
      await tx.query("update city_events set hosted = true, capacity = $2 where id = $1", [id, capacity]);
    });
  } catch (err) {
    if (/column|relation/i.test((err as Error).message)) throw new AppError(503, "Hosted events need a quick database update (supabase/018_growth.sql).");
    throw err;
  }
  return { ...e, hosted: true, capacity: capacity ?? undefined };
}

/** Run it again: same details a week later (or on another date), fresh RSVPs. */
export async function repeatHosted(adminId: string, eventId: string, startsOn?: string): Promise<CityEvent> {
  await requireAdmin(adminId);
  const e = await getEvent(eventId, adminId);
  if (!e || !e.hosted) throw new AppError(404, "Not found.");
  let next = startsOn;
  if (!next) {
    const t = new Date(`${e.startsOn}T12:00:00Z`);
    do t.setUTCDate(t.getUTCDate() + 7); while (t.toISOString().slice(0, 10) < todayInLondon());
    next = t.toISOString().slice(0, 10);
  }
  return createHosted(adminId, {
    title: e.title, summary: e.summary, startsOn: next, timeText: e.timeText, venue: e.venue, address: e.address, url: e.url, imageUrl: e.imageUrl?.startsWith("https://") ? e.imageUrl : undefined,
    capacity: e.capacity ?? null, category: e.category, activityId: e.activityId, city: e.id.startsWith(TORONTO_PREFIX) ? "toronto" : "london", priceText: e.priceText,
  });
}

export async function updateHosted(adminId: string, eventId: string, patch: { capacity?: number | null; hidden?: boolean }) {
  await requireAdmin(adminId);
  const d = await db();
  if (patch.capacity !== undefined) {
    const c = patch.capacity === null ? null : Math.round(Number(patch.capacity));
    if (c !== null && !(c >= 2 && c <= 500)) throw new AppError(400, "Spots must be between 2 and 500.");
    await d.query("update city_events set capacity = $2, updated_at = now() where id = $1 and hosted", [eventId, c]);
  }
  if (patch.hidden !== undefined) await d.query("update city_events set status = $2, updated_at = now() where id = $1 and hosted", [eventId, patch.hidden ? "hidden" : "published"]);
  return adminPromo(adminId);
}

// ---------- admin ----------

const dayStr = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? "")).slice(0, 10);

/** Partner events with their totals, and hosted events with who's coming (for check-in). */
export async function adminPromo(adminId: string) {
  await requireAdmin(adminId);
  const d = await db();
  try {
    const since = todayInLondon(new Date(Date.now() - 60 * 864e5));
    const stats = `
      (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'going') as going,
      (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'interested') as interested,
      (select count(*)::int from growth_events g where g.type = 'partner_view' and g.target = 'event:' || e.id) as views,
      (select count(*)::int from growth_events g where g.type = 'share' and g.target = 'event:' || e.id) as shares`;
    const partners = await d.query(
      `select e.id, e.title, e.starts_on, e.venue, e.partner, e.partner_until, ${stats} from city_events e
        where e.partner is not null and e.starts_on >= $1 order by e.starts_on desc limit 60`,
      [since],
    );
    const hosted = await d.query(
      `select e.id, e.title, e.starts_on, e.time_text, e.venue, e.capacity, e.status, ${stats} from city_events e
        where e.hosted and e.starts_on >= $1 order by e.starts_on desc limit 40`,
      [since],
    );
    const people = hosted.length
      ? await d.query(
        `select r.event_id, u.name, u.username, r.state from city_event_rsvps r join users u on u.id = r.user_id where r.event_id = any($1::text[]) order by r.created_at`,
        [hosted.map((r) => r.id)],
      )
      : [];
    return {
      available: true as const,
      partners: partners.map((r) => ({
        id: r.id as string, title: r.title as string, startsOn: dayStr(r.starts_on), venue: r.venue as string, partner: r.partner as string,
        until: r.partner_until ? dayStr(r.partner_until) : null, going: r.going as number, interested: r.interested as number, views: r.views as number, shares: r.shares as number,
      })),
      hosted: hosted.map((r) => ({
        id: r.id as string, title: r.title as string, startsOn: dayStr(r.starts_on), timeText: r.time_text as string, venue: r.venue as string,
        capacity: r.capacity == null ? null : Number(r.capacity), hidden: r.status === "hidden", going: r.going as number, interested: r.interested as number,
        people: people.filter((p) => p.event_id === r.id).map((p) => ({ name: p.name as string, username: (p.username ?? "") as string, state: p.state as string })),
      })),
    };
  } catch {
    return { available: false as const, partners: [], hosted: [] };
  }
}
export type AdminPromo = Awaited<ReturnType<typeof adminPromo>>;
