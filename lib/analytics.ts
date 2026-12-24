// First-party product analytics. Stored in our own database, nothing sent to third parties.
// What we keep per event: who (account id), what happened, which activity, which feed slot, when.
// What we never keep: IP address, device or browser details, location, or search text.
// Events are deleted with the account, included in "Download my data", and purged after 180 days.
import { db, newId, now, type Tx } from "./db";
import { AppError } from "./errors";
import { visitStart } from "./visits";
import type { SlotStats } from "./recommend";
import { CATEGORIES, CATEGORY_LABELS } from "./types";
import { surveyResults } from "./survey";

export const EVENT_TYPES = [
  "impression", // a card was on screen in the feed
  "view", // opened an activity's details
  "interested",
  "want_to_try",
  "not_for_me",
  "save", // saved to the Life Board
  "plan", // moved to Planning
  "tried", // marked as tried / doing it now
  "reflect", // wrote a reflection
  "outbound", // tapped the website, booking or directions link
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Only these can be sent from the browser; the rest are recorded by the server itself. */
export const CLIENT_EVENT_TYPES: EventType[] = ["impression", "outbound"];
const SLOTS = ["familiar", "adjacent", "surprise"];
export const RETENTION_DAYS = 180;

/** Events that count as someone engaging with a card. */
const ENGAGED = ["view", "interested", "want_to_try", "save", "plan", "tried", "outbound"];

export interface TrackInput {
  type: EventType;
  activityId?: string;
  slot?: string;
}

/**
 * Record events. Never throws: analytics must not break the app (e.g. before the
 * events table exists online). Actions inherit the feed slot of the card they came
 * from, so we can tell whether surprises and adjacent picks land.
 */
export async function track(userId: string, events: TrackInput | TrackInput[]): Promise<void> {
  const list = (Array.isArray(events) ? events : [events]).filter((e) => (EVENT_TYPES as readonly string[]).includes(e.type));
  if (!list.length) return;
  try {
    const d = await db();
    const rows: unknown[][] = [];
    for (const e of list) {
      let slot = e.slot && SLOTS.includes(e.slot) ? e.slot : null;
      if (!slot && e.activityId && e.type !== "impression") {
        const [r] = await d.query(
          "select slot from events where user_id = $1 and activity_id = $2 and type = 'impression' and created_at > now() - interval '7 days' order by created_at desc limit 1",
          [userId, e.activityId],
        );
        slot = r?.slot ?? null;
      }
      rows.push([newId("evt"), e.type, e.activityId ?? null, slot]);
    }
    // One trip for all of them: a screen of cards is a dozen or more, and a refresh waits for this.
    await d.query(
      `insert into events (id,user_id,type,activity_id,slot,created_at)
       select id, $1, type, activity_id, slot, $2 from unnest($3::text[], $4::text[], $5::text[], $6::text[]) as e(id, type, activity_id, slot)`,
      [userId, now(), ...[0, 1, 2, 3].map((i) => rows.map((r) => r[i]))],
    );
  } catch (err) {
    console.warn("analytics: event not recorded", (err as Error).message);
  }
}

/** Browser-sent events: impressions (batched) and outbound link taps. Ids must be real activities. */
export async function trackFromClient(userId: string, raw: unknown) {
  const items = (Array.isArray(raw) ? raw : []).slice(0, 60) as Record<string, unknown>[];
  const wanted = items
    .filter((e) => e && CLIENT_EVENT_TYPES.includes(e.type as EventType) && typeof e.activityId === "string")
    .map((e) => ({ type: e.type as EventType, activityId: String(e.activityId).slice(0, 64), slot: typeof e.slot === "string" ? e.slot : undefined }));
  if (!wanted.length) return { recorded: 0 };
  const d = await db();
  const ids = [...new Set(wanted.map((e) => e.activityId))];
  const known = new Set((await d.query("select id from activities where id = any($1::text[]) and status = 'published'", [ids])).map((r) => r.id));
  // Don't count the same card twice in one hour: re-renders and scrolling back aren't new impressions.
  let recent = new Set<string>();
  try {
    recent = new Set(
      (await d.query("select activity_id from events where user_id = $1 and type = 'impression' and created_at > now() - interval '1 hour'", [userId])).map((r) => r.activity_id),
    );
  } catch {
    /* table may not exist yet */
  }
  const seen = new Set<string>();
  const keep = wanted.filter((e) => {
    if (!known.has(e.activityId)) return false;
    if (e.type !== "impression") return true;
    if (recent.has(e.activityId) || seen.has(e.activityId)) return false;
    seen.add(e.activityId);
    return true;
  });
  await track(userId, keep);
  return { recorded: keep.length };
}

/** How far back being shown something still counts against it. */
const SHOWN_DAYS = 14;
/**
 * What this person was shown before this visit, and when they last saw it. `refreshedAt` is when they pulled down to
 * refresh: everything shown up to then counts too.
 */
export async function shownBefore(userId: string, refreshedAt = 0, now = Date.now()): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  try {
    const rows = await (await db()).query(
      `select activity_id, created_at from events where user_id = $1 and type = 'impression' and activity_id is not null and created_at > now() - interval '${SHOWN_DAYS} days' order by created_at desc limit 4000`,
      [userId],
    );
    const times = rows.map((r) => new Date(r.created_at).getTime());
    const since = Math.max(refreshedAt, visitStart(times, now));
    rows.forEach((r, i) => { if (times[i] < since) out[r.activity_id] ??= times[i]; });
  } catch {
    /* no events table yet: nothing has been shown */
  }
  return out;
}

/** Per-person inputs for the recommender: recent impressions and how they respond to each slot. */
export async function feedHistory(userId: string): Promise<{ impressions: Record<string, number>; slotStats: SlotStats }> {
  const impressions: Record<string, number> = {};
  const slotStats: SlotStats = { surprise: { shown: 0, engaged: 0 }, other: { shown: 0, engaged: 0 } };
  try {
    const rows = await (await db()).query(
      "select type, activity_id, slot, count(*)::int n from events where user_id = $1 and created_at > now() - interval '30 days' group by type, activity_id, slot",
      [userId],
    );
    const engagedPairs = new Set<string>();
    for (const r of rows) {
      const bucket = r.slot === "surprise" ? slotStats.surprise : slotStats.other;
      if (r.type === "impression") {
        if (r.activity_id) impressions[r.activity_id] = (impressions[r.activity_id] ?? 0) + r.n;
        bucket.shown += r.n;
      } else if (ENGAGED.includes(r.type) && r.slot && r.activity_id && !engagedPairs.has(r.activity_id)) {
        engagedPairs.add(r.activity_id); // count each card once, however many things they did with it
        bucket.engaged += 1;
      }
    }
  } catch {
    /* no events table yet: defaults */
  }
  return { impressions, slotStats };
}

/** Has this person opened this activity before? (Only the first view teaches the recommender.) */
export async function viewedBefore(userId: string, activityId: string): Promise<boolean> {
  try {
    return (await (await db()).query("select 1 from events where user_id = $1 and activity_id = $2 and type = 'view' limit 1", [userId, activityId])).length > 0;
  } catch {
    return true;
  }
}

export async function purgeOldEvents(tx: Tx) {
  await tx.query(`delete from events where created_at < now() - interval '${RETENTION_DAYS} days'`);
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/**
 * Admin analytics for the pilot. Real testers only (no demo accounts or admins).
 * Focused on the brief's measures: do people go from saving to planning to actually
 * trying things, do they come back, and do they branch out into new areas.
 */
export async function adminAnalytics(adminId: string, days = 28) {
  const d = await db();
  const [me] = await d.query("select role from users where id = $1", [adminId]);
  if (me?.role !== "admin") throw new AppError(403, "Admins only.");
  days = [7, 28, 90].includes(days) ? days : 28;
  try {
    await purgeOldEvents(d);
  } catch {
    return { ready: false as const, days };
  }
  const real = "select id from users where role = 'user' and not is_demo";
  const win = `created_at > now() - interval '${days} days'`;
  const q = (sql: string, p: unknown[] = []) => d.query(sql, p);
  const n = async (sql: string) => Number((await q(sql))[0]?.n ?? 0);

  // Activity = any event or feedback tap.
  const activity = `(select user_id, created_at from events union all select user_id, created_at from feedback) x where x.user_id in (${real})`;
  const active7 = await n(`select count(distinct user_id)::int n from ${activity} and x.created_at > now() - interval '7 days'`);
  const activeWindow = await n(`select count(distinct user_id)::int n from ${activity} and x.${win}`);
  const returning7 = await n(
    `select count(*)::int n from (select user_id from ${activity} and x.created_at > now() - interval '7 days' group by user_id having count(distinct date(x.created_at)) >= 2) r`,
  );
  const lastWeek = await n(`select count(distinct user_id)::int n from ${activity} and x.created_at between now() - interval '14 days' and now() - interval '7 days'`);
  const cameBack = await n(
    `select count(*)::int n from (select distinct user_id from ${activity} and x.created_at between now() - interval '14 days' and now() - interval '7 days') a
     where a.user_id in (select user_id from events where created_at > now() - interval '7 days' union select user_id from feedback where created_at > now() - interval '7 days')`,
  );

  // Funnel: distinct (person, activity) pairs that got at least this far (saving straight into
  // Planning counts as saved too).
  const pairs = async (types: string[]) =>
    n(`select count(distinct (user_id, activity_id))::int n from events where ${win} and activity_id is not null and type = any('{${types.join(",")}}') and user_id in (${real})`);
  const funnel = {
    shown: await pairs(["impression"]),
    opened: await pairs(["view"]),
    saved: await pairs(["save", "want_to_try", "plan", "tried", "reflect"]),
    planned: await pairs(["plan", "tried", "reflect"]),
    tried: await pairs(["tried", "reflect"]),
  };

  // Do surprises and adjacent picks land?
  const slotRows = await q(
    `select coalesce(slot,'familiar') slot,
       count(distinct (user_id, activity_id)) filter (where type = 'impression')::int shown,
       count(distinct (user_id, activity_id)) filter (where type in ('view','interested','want_to_try','save','plan','tried','outbound'))::int engaged,
       count(distinct (user_id, activity_id)) filter (where type in ('want_to_try','save','plan','tried'))::int saved,
       count(distinct (user_id, activity_id)) filter (where type = 'not_for_me')::int passed
     from events where ${win} and user_id in (${real}) group by 1`,
  );
  const slots = ["familiar", "adjacent", "surprise"].map((slot) => {
    const r = slotRows.find((x) => x.slot === slot) ?? { shown: 0, engaged: 0, saved: 0, passed: 0 };
    return { slot, shown: r.shown, engaged: r.engaged, saved: r.saved, passed: r.passed, engageRate: pct(r.engaged, r.shown), saveRate: pct(r.saved, r.shown) };
  });

  // Branching out: people who tried something outside the interests they picked at sign-up.
  const triedRows = await q(
    `select e.user_id, a.category, coalesce(p.interests, '[]'::jsonb) interests from events e
     join activities a on a.id = e.activity_id left join preferences p on p.user_id = e.user_id
     where e.type in ('tried','reflect') and e.user_id in (${real}) group by 1,2,3`,
  );
  const triers = new Set(triedRows.map((r) => r.user_id));
  const branched = new Set(triedRows.filter((r) => !(r.interests as string[]).includes(r.category)).map((r) => r.user_id));
  const breadth = triers.size ? Math.round((triedRows.length / triers.size) * 10) / 10 : 0;

  const catRows = await q(
    `select a.category,
       count(*) filter (where e.type = 'impression')::int shown,
       count(distinct (e.user_id, e.activity_id)) filter (where e.type in ('save','want_to_try'))::int saved,
       count(distinct (e.user_id, e.activity_id)) filter (where e.type in ('tried','reflect'))::int tried,
       count(distinct (e.user_id, e.activity_id)) filter (where e.type = 'not_for_me')::int passed
     from events e join activities a on a.id = e.activity_id where e.${win} and e.user_id in (${real}) group by 1`,
  );
  const categories = CATEGORIES.map((c) => {
    const r = catRows.find((x) => x.category === c) ?? { shown: 0, saved: 0, tried: 0, passed: 0 };
    return { category: c, label: CATEGORY_LABELS[c], shown: r.shown, saved: r.saved, tried: r.tried, passed: r.passed };
  });

  const top = await q(
    `select a.id, a.title, a.category,
       count(distinct e.user_id) filter (where e.type in ('save','want_to_try'))::int saved,
       count(distinct e.user_id) filter (where e.type in ('tried','reflect'))::int tried,
       count(distinct e.user_id) filter (where e.type = 'view')::int opened
     from events e join activities a on a.id = e.activity_id where e.${win} and e.user_id in (${real})
     group by 1,2,3 having count(*) filter (where e.type <> 'impression') > 0 order by saved desc, tried desc, opened desc limit 10`,
  );

  const daily = await q(
    `select to_char(date(x.created_at), 'YYYY-MM-DD') as day, count(distinct x.user_id)::int users from ${activity} and x.created_at > now() - interval '14 days' group by 1 order by 1`,
  );

  return {
    ready: true as const,
    days,
    people: {
      testers: await n(`select count(*)::int n from (${real}) u`),
      active7,
      activeWindow,
      returning7,
      weeklyRetention: pct(cameBack, lastWeek),
      lastWeekActive: lastWeek,
    },
    funnel,
    conversion: { openRate: pct(funnel.opened, funnel.shown), savesToPlans: pct(funnel.planned, funnel.saved), plansToTried: pct(funnel.tried, funnel.planned) },
    slots,
    exploration: { triedAnything: triers.size, branchedOut: branched.size, branchedPct: pct(branched.size, triers.size), categoriesPerTrier: breadth },
    categories,
    top,
    daily,
    survey: await surveyResults(days),
  };
}

export type Analytics = Awaited<ReturnType<typeof adminAnalytics>>;
