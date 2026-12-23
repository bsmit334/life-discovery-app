// What's on: dated events and promotions around London.
// Three sources: the curated list researched by hand (lib/data/city-events.json), official
// feeds and APIs fetched once a day (lib/feeds.ts), and members' own posts, which go live
// right away and can be reported and hidden.
import { eventImage } from "./photoFilter";
import { screenText } from "./moderationServer";
import { DEFAULT_CITY, eventCitySql, TORONTO_PREFIX, type CityId } from "./cities";
import curated from "./data/city-events.json";
import torontoCurated from "./data/toronto/city-events.json";
import descriptions from "./data/event-descriptions.json";
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError } from "./errors";
import { addressLine } from "./place";
import { kindOfPath, objectExists, ownsPath, publicUrl } from "./storage";
import { flagOn } from "./flags";
import { CATEGORIES, type Category } from "./types";

export type EventKind = "event" | "promotion" | "class";
export type NoteKind = "tip" | "meetup" | "link" | "deal";

export interface CityEvent {
  id: string;
  title: string;
  summary: string;
  kind: EventKind;
  category: Category;
  tags: string[];
  startsOn: string; // YYYY-MM-DD
  endsOn?: string;
  timeText: string;
  venue: string;
  address?: string;
  lat?: number;
  lng?: number;
  url?: string;
  imageUrl?: string;
  /** Where imageUrl came from when we found it on the event's own page ("palacetheatre.ca"). */
  imageCredit?: string;
  priceText: string;
  source: "curated" | "feed" | "member";
  sourceId?: string;
  externalId?: string;
  verification: string;
  activityId?: string;
  submittedBy?: string;
  status: "published" | "hidden";
  createdAt: string;
  /** A Lively First: hosted by Lively, with a cap on how many can say they're going. */
  hosted?: boolean;
  capacity?: number;
  /** A Lively partner's event (card show, hockey game, market): labelled and shown in the partner row. */
  partner?: string;
  /** The partner paid for the boost (lib/promote.ts): labelled "Sponsored" instead of "Lively partner". */
  partnerPaid?: boolean;
}

export interface CityEventView extends CityEvent {
  going: number;
  interested: number;
  myRsvp?: "going" | "interested";
  author?: { username: string; name: string };
}

export interface EventNote { id: string; eventId: string; kind: NoteKind; text: string; url?: string; createdAt: string; author: { username: string; name: string }; mine: boolean }

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);
const opt = <T>(v: T | null | undefined) => (v === null ? undefined : v);

/** Whether our own written description says it's free to go. "The TTC is free" or a band called Free doesn't count. */
export const saysFree = (summary: string) => /(?:^|[.!?] )Free(?:,|\.| to (?:walk|attend|enter|visit|watch|join)\b| entry\b| admission\b)|(?:\b[Aa]n?|'s) free [^.,]*?(?:festival|event|concert|show|market|New Year's Eve)\b/.test(summary);

/**
 * Events from our own researched list are read as the list has them now (wording, price, dates, place and
 * link), so a correction there shows at once. (The database copy was made once and is never refreshed.)
 */
function corrected(r: Row): Row {
  if (r.source !== "curated") return r;
  const c = curatedById().get(r.id);
  return c ? {
    ...r, title: c.title, summary: c.summary || r.summary, time_text: c.timeText || r.time_text, price_text: c.priceText || r.price_text,
    starts_on: c.startsOn, ends_on: c.endsOn ?? null, venue: c.venue, address: c.address ?? null, url: c.url ?? r.url, verification: c.verification,
  } : r;
}

/** The same correction for screens that only read an event's name and place: a chat card, a search result, a friend's plan. */
export function listedAt(id: string, r: { title: string; venue: string }): { title: string; venue: string } {
  const c = curatedById().get(id);
  return { title: c?.title ?? r.title, venue: c?.venue ?? r.venue };
}

/** Still listed, with "Sold out" on it, but never suggested to someone. */
export const isSoldOut = (e: Pick<CityEvent, "title" | "priceText">) => /\bsold[ -]out\b/i.test(`${e.title} ${e.priceText}`);
export const toCityEvent = (row: Row): CityEvent => rowToEvent(corrected(row));
const rowToEvent = (r: Row): CityEvent => ({
  id: r.id, title: r.title, summary: r.summary, kind: r.kind, category: r.category, tags: r.tags ?? [], startsOn: day(r.starts_on)!, endsOn: day(r.ends_on),
  timeText: r.time_text, venue: r.venue, address: opt(r.address), lat: r.lat == null ? undefined : Number(r.lat), lng: r.lng == null ? undefined : Number(r.lng),
  url: opt(r.url), imageUrl: eventImage(r.image_url), imageCredit: opt(r.image_credit), priceText: r.price_text || (r.source === "curated" && saysFree(r.summary) ? "Free" : ""), source: r.source, sourceId: opt(r.source_id), externalId: opt(r.external_id),
  verification: r.verification, activityId: opt(r.activity_id), submittedBy: opt(r.submitted_by), status: r.status,
  hosted: r.hosted ? true : undefined, capacity: r.capacity == null ? undefined : Number(r.capacity),
  partner: r.partner && (!r.partner_until || String(day(r.partner_until)) >= todayInLondon()) ? String(r.partner) : undefined,
  ...(r.partner && r.partner_paid ? { partnerPaid: true } : {}),
  createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
});

/** Today's date in London, Ontario (YYYY-MM-DD). */
export function todayInLondon(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

// ---------- guessing a category from the text ----------
const RULES: [RegExp, Category][] = [
  [/comed|stand-?up|improv|night ?club|dj\b|dance party|karaoke|trivia|pub crawl|nye|bar\b|rum runners|system saturdays/i, "nightlife"],
  [/concert|tour\b|live music|band|symphon|orchestra|jazz|choir|tribute|album|acoustic|festival|theatre|theater|musical|play\b|ballet|opera|film|art\b|gallery|craft|pottery|paint/i, "creative"],
  [/hockey|knights|basketball|soccer|baseball|run\b|5k|marathon|yoga|fitness|skate|ski|hike|cycl|climb|cheer|globetrotters|sport/i, "movement"],
  [/food|taste|beer|wine|sips|brew|market|cook|dinner|brunch/i, "food"],
  [/collect|comic|card|pok[eé]mon|lego|expo|show\b|vinyl|record fair|car show|antique/i, "collecting"],
  [/career|job fair|network|pitch|startup|workshop|class|lecture|talk|library|learn/i, "learning"],
  [/trip|tour of|day trip/i, "travel"],
];
export function guessCategory(text: string, fallback: Category = "community"): Category {
  for (const [re, c] of RULES) if (re.test(text)) return c;
  return fallback;
}
const TYPE_CAT: Record<string, Category> = { Music: "creative", Theatre: "creative", Dance: "creative", Comedy: "nightlife", Nightlife: "nightlife", Sports: "movement", Family: "community", Seasonal: "community", Collectibles: "collecting", Market: "collecting", Expo: "collecting", "Food & drink": "food" };

/** Trim a source's own description to a few sentences for the event page. Never adds words. */
export function shortDescription(text: string | undefined, max = 420): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > max * 0.4 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\-–]$/, "")}…`;
}

// ---------- seeding the researched list ----------
type Curated = { id: string; startsOn: string; endsOn: string | null; title: string; type: string; venue: string; address: string; url: string; source: string; verification: string; /** "7 pm", when the official schedule gives one. */ time?: string; /** "Free", only when the event's own description says so. */ price?: string };
export function curatedEvents(): CityEvent[] {
  return ([...curated, ...torontoCurated] as Curated[]).map((c) => ({
    id: c.id, title: c.title, summary: (descriptions as Record<string, string>)[c.id] ?? "", kind: "event", category: TYPE_CAT[c.type] ?? guessCategory(c.title), tags: [c.type.toLowerCase()], startsOn: c.startsOn,
    endsOn: c.endsOn ?? undefined, timeText: c.time ?? "", venue: c.venue, address: c.address || undefined, url: c.url || undefined, priceText: c.price ?? "",
    source: "curated", sourceId: "curated", externalId: c.id, verification: `${c.verification} (source: ${c.source})`, status: "published", createdAt: now(),
  }));
}

let byId: Map<string, CityEvent> | undefined;
const curatedById = () => (byId ??= new Map(curatedEvents().map((e) => [e.id, e])));

export const DEFAULT_SOURCES = [
  { id: "src_ticketmaster", name: "Ticketmaster: events within 40 km of London", kind: "ticketmaster", url: "", category: null },
  { id: "src_tor_ticketmaster", name: "Ticketmaster: events within 25 km of downtown Toronto", kind: "ticketmaster", url: "", category: null },
];

export async function seedCityEvents(database: Awaited<ReturnType<typeof db>>): Promise<boolean> {
  try {
    const [{ n }] = await database.query<{ n: number }>("select count(*)::int as n from city_events where source = 'curated'");
    const list = curatedEvents();
    if (n < list.length) await database.transaction(async (tx) => { for (const e of list) await upsertEvent(tx, e, false); });
    // Written descriptions added after the first import: fill them in where a listing still has none.
    const [{ empty }] = await database.query<{ empty: number }>("select count(*)::int as empty from city_events where source = 'curated' and summary = ''");
    if (empty > 0) {
      await database.transaction(async (tx) => {
        for (const e of list) if (e.summary) await tx.query("update city_events set summary = $2 where id = $1 and source = 'curated' and summary = ''", [e.id, e.summary]);
      });
    }
    // Start times found after the first import: only where a listing still has none.
    const timed = list.filter((e) => e.timeText);
    const [{ late }] = await database.query<{ late: number }>("select count(*)::int as late from city_events where source = 'curated' and time_text = '' and id = any($1::text[])", [timed.map((e) => e.id)]);
    if (late > 0) {
      await database.transaction(async (tx) => {
        for (const e of timed) await tx.query("update city_events set time_text = $2 where id = $1 and source = 'curated' and time_text = ''", [e.id, e.timeText]);
      });
    }
    // An event found to run longer than first listed stays on the list to its real last day.
    const longer = list.filter((e) => e.endsOn);
    const [{ short }] = await database.query<{ short: number }>(
      "select count(*)::int as short from city_events e join unnest($1::text[], $2::text[]) as l(id, last) on l.id = e.id where e.source = 'curated' and coalesce(e.ends_on, e.starts_on) < l.last::date",
      [longer.map((e) => e.id), longer.map((e) => e.endsOn)],
    );
    if (short > 0) {
      await database.transaction(async (tx) => {
        for (const e of longer) await tx.query("update city_events set ends_on = $2 where id = $1 and source = 'curated' and coalesce(ends_on, starts_on) < $2::date", [e.id, e.endsOn]);
      });
    }
    for (const s of DEFAULT_SOURCES) {
      await database.query("insert into event_sources (id,name,kind,url,category) values ($1,$2,$3,$4,$5) on conflict (id) do nothing", [s.id, s.name, s.kind, s.url, s.category]);
    }
    return true;
  } catch (e) {
    // Online, the tables come from supabase/006_city_events.sql; until it's applied, What's on is just empty.
    console.error("seedCityEvents", (e as Error).message);
    return false;
  }
}

/** Insert an event, or (update = true) refresh one already imported from the same source. */
export async function upsertEvent(tx: Tx, e: CityEvent, update: boolean): Promise<"new" | "updated" | "same"> {
  const params = [e.id, e.title, e.summary, e.kind, e.category, JSON.stringify(e.tags), e.startsOn, e.endsOn ?? null, e.timeText, e.venue, e.address ?? null, e.lat ?? null, e.lng ?? null,
    e.url ?? null, e.imageUrl ?? null, e.priceText, e.source, e.sourceId ?? null, e.externalId ?? null, e.verification, e.activityId ?? null, e.submittedBy ?? null, e.status];
  const cols = "id,title,summary,kind,category,tags,starts_on,ends_on,time_text,venue,address,lat,lng,url,image_url,price_text,source,source_id,external_id,verification,activity_id,submitted_by,status";
  const vals = params.map((_, i) => `$${i + 1}${i === 5 ? "::jsonb" : ""}`).join(",");
  const conflict = update
    ? "on conflict (source_id, external_id) do update set title=excluded.title, summary=excluded.summary, starts_on=excluded.starts_on, ends_on=excluded.ends_on, time_text=excluded.time_text, venue=excluded.venue, address=excluded.address, url=excluded.url, image_url=coalesce(excluded.image_url, city_events.image_url), price_text=excluded.price_text, updated_at=now() returning (xmax = 0) as inserted"
    : "on conflict do nothing returning true as inserted";
  const rows = await tx.query<{ inserted: boolean }>(`insert into city_events (${cols}) values (${vals}) ${conflict}`, params);
  return rows.length === 0 ? "same" : rows[0].inserted ? "new" : "updated";
}

// ---------- reading ----------
export interface ListOpts { city?: CityId; from?: string; to?: string; category?: Category | "all"; kind?: EventKind | "all"; q?: string; limit?: number; mine?: boolean }

export async function listEvents(viewerId: string, o: ListOpts = {}): Promise<CityEventView[]> {
  const d = await db();
  const from = o.from ?? todayInLondon();
  const params: unknown[] = [from, viewerId];
  let where = `e.status = 'published' and coalesce(e.ends_on, e.starts_on) >= $1 and ${eventCitySql(o.city ?? DEFAULT_CITY)}`;
  if (o.to) { params.push(o.to); where += ` and e.starts_on <= $${params.length}`; }
  if (o.category && o.category !== "all") { params.push(o.category); where += ` and e.category = $${params.length}`; }
  if (o.kind && o.kind !== "all") { params.push(o.kind); where += ` and e.kind = $${params.length}`; }
  if (o.q) { params.push(`%${o.q.toLowerCase()}%`); where += ` and lower(e.title || ' ' || e.venue || ' ' || e.summary) like $${params.length}`; }
  if (o.mine) where += " and (e.submitted_by = $2 or exists (select 1 from city_event_rsvps r where r.event_id = e.id and r.user_id = $2))";
  params.push(Math.min(o.limit ?? 300, 500));
  const rows = await d.query(
    `select e.*, u.username as a_username, u.name as a_name,
       (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'going' and r.visibility <> 'private') as going,
       (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'interested') as interested,
       (select r.state from city_event_rsvps r where r.event_id = e.id and r.user_id = $2) as my_rsvp
     from city_events e left join users u on u.id = e.submitted_by
     where ${where} order by e.starts_on, e.title limit $${params.length}`,
    params,
  );
  const show = await previewPhotosOn();
  return rows.map((r) => toView(r, show));
}

/** Photos found on an event's own web page carry a credit; an admin can switch those off (lib/flags.ts). Ticket feeds' images stay. */
export const previewPhotosOn = async () => !(await flagOn("hide_website_photos"));

function toView(r: Row, showPreviews: boolean): CityEventView {
  return { ...toCityEvent(r.image_credit && !showPreviews ? { ...r, image_url: null, image_credit: null } : r), going: r.going ?? 0, interested: r.interested ?? 0, myRsvp: opt(r.my_rsvp), author: r.a_username ? { username: r.a_username, name: r.a_name } : undefined };
}

export async function getEvent(id: string, viewerId: string): Promise<CityEventView | null> {
  const d = await db();
  const [r] = await d.query(
    `select e.*, u.username as a_username, u.name as a_name,
       (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'going' and r.visibility <> 'private') as going,
       (select count(*)::int from city_event_rsvps r where r.event_id = e.id and r.state = 'interested') as interested,
       (select r.state from city_event_rsvps r where r.event_id = e.id and r.user_id = $2) as my_rsvp
     from city_events e left join users u on u.id = e.submitted_by where e.id = $1`,
    [id, viewerId],
  );
  if (!r) return null;
  const v = toView(r, await previewPhotosOn());
  if (v.status !== "published" && v.submittedBy !== viewerId) {
    const [me] = await d.query("select role from users where id = $1", [viewerId]);
    if (me?.role !== "admin") return null;
  }
  return v;
}

export async function eventNotes(eventId: string, viewerId: string): Promise<EventNote[]> {
  const rows = await (await db()).query(
    "select n.*, u.username, u.name from city_event_notes n join users u on u.id = n.user_id where n.event_id = $1 and n.status = 'published' order by n.created_at",
    [eventId],
  );
  return rows.map((r) => ({ id: r.id, eventId: r.event_id, kind: r.kind, text: r.text, url: opt(r.url), createdAt: String(r.created_at), author: { username: r.username, name: r.name }, mine: r.user_id === viewerId }));
}

// ---------- members ----------
const KINDS: EventKind[] = ["event", "promotion", "class"];
const NOTE_KINDS: NoteKind[] = ["tip", "meetup", "link", "deal"];
const isDay = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function cleanUrl(u: unknown): string | undefined {
  if (typeof u !== "string" || !u.trim()) return undefined;
  try {
    const url = new URL(u.trim().startsWith("http") ? u.trim() : `https://${u.trim()}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    return url.toString();
  } catch {
    throw new AppError(400, "That link doesn't look like a web address.");
  }
}

export interface EventInput { title: string; summary?: string; kind?: string; category?: string; startsOn: string; endsOn?: string; timeText?: string; venue: string; address?: string; url?: string; priceText?: string; activityId?: string; imageUrl?: string;
  /** Unit, suite or floor. Joined onto the address. */ unit?: string;
  /** A photo they just uploaded. An empty string takes the current one off when editing. */ photoPath?: string }

/** The parts of an event a member writes, checked. `before` is the event being edited. */
async function readEvent(userId: string, input: EventInput, before?: CityEvent) {
  const title = String(input.title ?? "").trim().slice(0, 120);
  const venue = String(input.venue ?? "").trim().slice(0, 120);
  if (title.length < 3) throw new AppError(400, "Give it a title.");
  if (!venue) throw new AppError(400, "Where is it? Add a venue or 'Online'.");
  if (!isDay(input.startsOn)) throw new AppError(400, "Pick a date.");
  if (input.endsOn && (!isDay(input.endsOn) || input.endsOn < input.startsOn)) throw new AppError(400, "The end date must be on or after the start date.");
  if (input.startsOn < todayInLondon() && input.startsOn !== before?.startsOn) throw new AppError(400, "That date has already passed.");
  const kind = (KINDS as string[]).includes(input.kind ?? "") ? (input.kind as EventKind) : "event";
  const summary = String(input.summary ?? "").trim().slice(0, 2000);
  const category = (CATEGORIES as readonly string[]).includes(input.category ?? "") ? (input.category as Category) : guessCategory(`${title} ${summary}`);
  const d = await db();
  let activityId: string | undefined;
  if (input.activityId) {
    const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId]);
    activityId = a?.id;
  }
  let imageUrl = before?.imageUrl;
  if (input.photoPath === "") imageUrl = undefined;
  else if (input.photoPath) {
    if (!ownsPath(userId, input.photoPath) || kindOfPath(input.photoPath) !== "image" || !(await objectExists(input.photoPath))) throw new AppError(400, "That photo didn't upload. Try again.");
    imageUrl = publicUrl(input.photoPath);
  } else if (input.imageUrl?.startsWith("/api/media/")) imageUrl = input.imageUrl;
  return {
    title, summary, kind, category, tags: [kind], startsOn: input.startsOn, endsOn: input.endsOn || undefined,
    timeText: String(input.timeText ?? "").trim().slice(0, 80), venue, address: addressLine({ address: String(input.address ?? ""), unit: String(input.unit ?? "") }).slice(0, 200) || undefined,
    url: cleanUrl(input.url), imageUrl, priceText: String(input.priceText ?? "").trim().slice(0, 60), activityId,
  };
}

/** Members' posts go live right away (Brenden's call, Dec 20 2026); anyone can report them. */
export async function createEvent(userId: string, input: EventInput, city: CityId = DEFAULT_CITY): Promise<CityEvent> {
  const written = await readEvent(userId, input);
  const d = await db();
  const recent = await d.query<{ n: number }>("select count(*)::int as n from city_events where submitted_by = $1 and created_at > now() - interval '1 day'", [userId]);
  if (recent[0].n >= 10) throw new AppError(429, "That's a lot of posts for one day. Try again tomorrow.");
  const e: CityEvent = {
    id: city === "toronto" ? `${TORONTO_PREFIX}${newId("cev")}` : newId("cev"), ...written,
    source: "member", verification: "Posted by a member", submittedBy: userId, status: "published", createdAt: now(),
  };
  await d.transaction((tx) => upsertEvent(tx, e, false));
  await d.query("insert into city_event_rsvps (user_id,event_id,state) values ($1,$2,'going') on conflict do nothing", [userId, e.id]);
  return e;
}

/** Fix or move your own event. People who said they're going hear about a new day, time or place. */
export async function updateOwnEvent(userId: string, eventId: string, input: EventInput): Promise<CityEvent> {
  const d = await db();
  const [row] = await d.query("select * from city_events where id = $1", [eventId]);
  if (!row || row.submitted_by !== userId) throw new AppError(404, "Not found.");
  const before = toCityEvent(row);
  const e: CityEvent = { ...before, ...(await readEvent(userId, input, before)) };
  await d.query(
    `update city_events set title=$2, summary=$3, kind=$4, category=$5, tags=$6::jsonb, starts_on=$7, ends_on=$8, time_text=$9, venue=$10, address=$11, url=$12, image_url=$13, image_credit=$14, price_text=$15, activity_id=$16, updated_at=now() where id=$1`,
    [eventId, e.title, e.summary, e.kind, e.category, JSON.stringify(e.tags), e.startsOn, e.endsOn ?? null, e.timeText, e.venue, e.address ?? null, e.url ?? null, e.imageUrl ?? null,
      e.imageUrl === before.imageUrl ? before.imageCredit ?? null : null, e.priceText, e.activityId ?? null],
  );
  const what = [
    (e.startsOn !== before.startsOn || e.endsOn !== before.endsOn) && "day", e.timeText !== before.timeText && "time",
    (e.venue !== before.venue || e.address !== before.address) && "place",
  ].filter(Boolean).join(" and ");
  if (what && e.status === "published" && (e.endsOn ?? e.startsOn) >= todayInLondon()) {
    const { notify } = await import("./notifications");
    const going = await d.query("select user_id from city_event_rsvps where event_id = $1 and user_id <> $2 limit 500", [eventId, userId]);
    for (const g of going) {
      await notify(g.user_id, {
        kind: "schedule_change", title: `New ${what}: ${e.title}`, body: [`${e.startsOn}${e.timeText ? `, ${e.timeText}` : ""}`, e.venue].join(" · "),
        url: `/events/${eventId}`, dedupe: `event_change:${eventId}:${e.startsOn}:${e.timeText}:${e.venue}:${e.address ?? ""}`,
      }).catch(() => false);
    }
  }
  return e;
}

export async function deleteOwnEvent(userId: string, eventId: string) {
  const d = await db();
  const [e] = await d.query("select submitted_by from city_events where id = $1", [eventId]);
  if (!e || e.submitted_by !== userId) throw new AppError(404, "Not found.");
  await d.query("delete from city_events where id = $1", [eventId]);
}

export async function setRsvp(userId: string, eventId: string, state: "going" | "interested" | null) {
  const d = await db();
  const [e] = await d.query("select * from city_events where id = $1", [eventId]);
  if (!e || e.status !== "published") throw new AppError(404, "That event isn't available.");
  // Lively Firsts have a fixed number of spots.
  if (state === "going" && e.hosted && e.capacity != null) {
    const [c] = await d.query(
      "select count(*) filter (where state = 'going')::int as going, bool_or(user_id = $2 and state = 'going') as mine from city_event_rsvps where event_id = $1",
      [eventId, userId],
    );
    if (!c?.mine && (c?.going ?? 0) >= Number(e.capacity)) throw new AppError(409, "This one's full. Tap Interested and we'll keep you posted on the next one.");
  }
  const [had] = await d.query("select state from city_event_rsvps where user_id = $1 and event_id = $2", [userId, eventId]);
  if (state === null) await d.query("delete from city_event_rsvps where user_id = $1 and event_id = $2", [userId, eventId]);
  else if (state === "going" || state === "interested")
    await d.query("insert into city_event_rsvps (user_id,event_id,state) values ($1,$2,$3) on conflict (user_id,event_id) do update set state = excluded.state", [userId, eventId, state]);
  else throw new AppError(400, "Pick going or interested.");
  if ((had?.state ?? null) !== state) {
    // Going to a comedy night says as much as planning one from the ideas. Changing your mind takes it back.
    const { learnAbout } = await import("./services");
    const about = { category: e.category as string, tags: (e.tags ?? []) as string[], title: e.title as string };
    if (had) await learnAbout(userId, about, had.state === "going" ? "plan" : "interested", true);
    if (state) await learnAbout(userId, about, state === "going" ? "plan" : "interested");
  }
  return getEvent(eventId, userId);
}

/** Members add their own touches to any event: a tip, a "who wants to go together?" meetup, a link or a deal. */
export async function addNote(userId: string, eventId: string, input: { kind: string; text: string; url?: string }) {
  const d = await db();
  const [e] = await d.query("select status from city_events where id = $1", [eventId]);
  if (!e || e.status !== "published") throw new AppError(404, "That event isn't available.");
  if (!(NOTE_KINDS as string[]).includes(input.kind)) throw new AppError(400, "Pick what you're adding.");
  const text = String(input.text ?? "").trim().slice(0, 500);
  if (text.length < 2) throw new AppError(400, "Write a few words.");
  await screenText(userId, "event note", text);
  const [{ n }] = await d.query<{ n: number }>("select count(*)::int as n from city_event_notes where user_id = $1 and created_at > now() - interval '1 hour'", [userId]);
  if (n >= 20) throw new AppError(429, "Slow down a little and try again soon.");
  const id = newId("cen");
  await d.query("insert into city_event_notes (id,event_id,user_id,kind,text,url) values ($1,$2,$3,$4,$5,$6)", [id, eventId, userId, input.kind, text, cleanUrl(input.url) ?? null]);
  return eventNotes(eventId, userId);
}

export async function deleteNote(userId: string, noteId: string) {
  const d = await db();
  const [n] = await d.query("select user_id, event_id from city_event_notes where id = $1", [noteId]);
  const [me] = await d.query("select role from users where id = $1", [userId]);
  if (!n || (n.user_id !== userId && me?.role !== "admin")) throw new AppError(404, "Not found.");
  await d.query("delete from city_event_notes where id = $1", [noteId]);
  return eventNotes(n.event_id, userId);
}

export async function reportEvent(userId: string, eventId: string, reason: string, noteId?: string) {
  const d = await db();
  await d.query("insert into city_event_reports (id,user_id,event_id,note_id,reason) values ($1,$2,$3,$4,$5)", [newId("cer"), userId, eventId, noteId ?? null, String(reason ?? "").slice(0, 500)]);
}

// ---------- admin ----------
async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

export async function adminEvents(adminId: string) {
  await requireAdmin(adminId);
  const d = await db();
  const reports = await d.query(
    `select r.id, r.reason, r.event_id, r.note_id, e.title, e.status, n.text as note_text from city_event_reports r
       join city_events e on e.id = r.event_id left join city_event_notes n on n.id = r.note_id where r.status = 'open' order by r.created_at desc limit 100`,
  );
  const recentMember = (await d.query("select e.*, u.username as a_username, u.name as a_name, 0 as going, 0 as interested from city_events e left join users u on u.id = e.submitted_by where e.source = 'member' order by e.created_at desc limit 30")).map((r) => toView(r, true));
  const sources = await d.query("select * from event_sources order by created_at");
  const [counts] = await d.query(
    "select count(*) filter (where status='published' and coalesce(ends_on,starts_on) >= current_date)::int as upcoming, count(*) filter (where source='feed')::int as from_feeds, count(*) filter (where source='member')::int as from_members from city_events",
  );
  return {
    reports: reports.map((r) => ({ id: r.id as string, reason: r.reason as string, eventId: r.event_id as string, noteId: opt(r.note_id) as string | undefined, title: r.title as string, status: r.status as string, noteText: opt(r.note_text) as string | undefined })),
    recentMember,
    sources: sources.map((s) => ({ id: s.id as string, name: s.name as string, kind: s.kind as string, url: s.url as string, category: opt(s.category) as string | undefined, enabled: !!s.enabled, lastRunAt: s.last_run_at ? new Date(s.last_run_at).toISOString() : undefined, lastStatus: s.last_status as string, lastCount: Number(s.last_count) })),
    counts: counts as { upcoming: number; from_feeds: number; from_members: number },
  };
}
export type AdminEvents = Awaited<ReturnType<typeof adminEvents>>;

export async function adminSetEventStatus(adminId: string, eventId: string, status: "published" | "hidden") {
  await requireAdmin(adminId);
  await (await db()).query("update city_events set status = $2, updated_at = now() where id = $1", [eventId, status]);
}

/** Take down an event's photo when its owner asks. The far-off date stops us from finding it again. */
export async function adminRemoveEventPhoto(adminId: string, eventId: string) {
  await requireAdmin(adminId);
  await (await db()).query("update city_events set image_url = null, image_credit = null, image_checked_at = '9999-01-01', updated_at = now() where id = $1", [eventId]);
}

export async function adminResolveEventReport(adminId: string, reportId: string, hide: boolean) {
  await requireAdmin(adminId);
  const d = await db();
  const [r] = await d.query("select event_id, note_id from city_event_reports where id = $1", [reportId]);
  if (!r) throw new AppError(404, "Not found.");
  if (hide) {
    if (r.note_id) await d.query("update city_event_notes set status = 'hidden' where id = $1", [r.note_id]);
    else await d.query("update city_events set status = 'hidden' where id = $1", [r.event_id]);
  }
  await d.query("update city_event_reports set status = 'resolved' where id = $1", [reportId]);
}

const SOURCE_KINDS = ["ics", "rss", "ticketmaster", "eventbrite", "jsonld"];
export async function adminSaveSource(adminId: string, input: { id?: string; name?: string; kind?: string; url?: string; category?: string; enabled?: boolean; remove?: boolean; city?: string }) {
  await requireAdmin(adminId);
  const d = await db();
  if (input.id && input.remove) { await d.query("delete from event_sources where id = $1", [input.id]); return; }
  if (input.id && input.enabled !== undefined && !input.kind) { await d.query("update event_sources set enabled = $2 where id = $1", [input.id, input.enabled]); return; }
  if (!SOURCE_KINDS.includes(input.kind ?? "")) throw new AppError(400, "Pick a feed type.");
  const name = String(input.name ?? "").trim().slice(0, 100);
  if (!name) throw new AppError(400, "Name the source.");
  const url = input.kind === "ticketmaster" ? "" : input.kind === "eventbrite" ? String(input.url ?? "").trim() : cleanUrl(input.url);
  if (input.kind !== "ticketmaster" && !url) throw new AppError(400, input.kind === "eventbrite" ? "Add the Eventbrite organizer ID." : "Add the feed's web address.");
  const category = (CATEGORIES as readonly string[]).includes(input.category ?? "") ? input.category : null;
  await d.query("insert into event_sources (id,name,kind,url,category) values ($1,$2,$3,$4,$5)", [input.city === "toronto" ? newId("src_tor") : newId("src"), name, input.kind, url, category]);
}
