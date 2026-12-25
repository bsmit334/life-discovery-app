// Monthly recap: "Your December: 6 firsts, 3 new places". Private to you; you choose to share it
// (the share card is drawn in your browser and holds no photos or names, only your numbers).
import { db } from "./db";
import { notify } from "./notifications";
import { toActivity } from "./repo";
import { MOMENT_KINDS } from "./yearKinds";
import { CATEGORY_LABELS, type Activity, type Category } from "./types";

const TZ = "America/Toronto";
const MONTH = /^\d{4}-\d{2}$/;

export interface Recap {
  month: string; // YYYY-MM
  label: string; // "December 2026"
  firsts: number;
  newPlaces: number;
  saved: number;
  nightsOut: number;
  friendPlans: number;
  posts: number;
  topArea?: string;
  highlights: Activity[];
  empty: boolean;
}

export const monthLabel = (month: string) =>
  new Date(month + "-15T12:00:00Z").toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
export function shiftMonth(month: string, n: number): string {
  const d = new Date(month + "-15T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
export const cleanMonth = (v: unknown, fallback: string) => (typeof v === "string" && MONTH.test(v) ? v : fallback);

/** SQL for isFirst() in lib/yearKinds.ts. */
const COUNTS_AS_FIRST = `(board_item_id is not null or activity_id is not null or text !~ '^[^:]*: (${MOMENT_KINDS.filter((k) => k.note).map((k) => k.note.replace(".", "\\.")).join("|")})')`;
const safe = async <T>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback);

export async function recapFor(userId: string, month: string): Promise<Recap> {
  const d = await db();
  const from = `${month}-01`;
  const to = `${shiftMonth(month, 1)}-01`;
  const inMonth = (col: string) => `(${col} at time zone '${TZ}')::date >= $2::date and (${col} at time zone '${TZ}')::date < $3::date`;
  const p = [userId, from, to];
  const count = async (sql: string) => Number((await safe(d.query(sql, p), [{ n: 0 }]))[0]?.n ?? 0);
  const tried = await safe(
    d.query(
      `select distinct on (a.id) a.*, r.created_at as r_at from reflections r join activities a on a.id = r.activity_id
        where r.user_id = $1 and ${inMonth("r.created_at")} order by a.id, r.created_at`,
      p,
    ),
    [] as Record<string, any>[],
  );
  const triedActs = tried.map(toActivity);
  const [firsts, saved, nightsOut, friendPlans, posts, savedCats] = await Promise.all([
    count(`select count(*)::int as n from reflections where user_id = $1 and ${COUNTS_AS_FIRST} and ${inMonth("created_at")}`),
    count(`select count(*)::int as n from board_items where user_id = $1 and ${inMonth("created_at")}`),
    count(`select count(*)::int as n from city_event_rsvps where user_id = $1 and state = 'going' and ${inMonth("created_at")}`),
    count(`select count(*)::int as n from plan_members where user_id = $1 and status = 'in' and ${inMonth("created_at")}`),
    count(`select count(*)::int as n from posts where user_id = $1 and status = 'published' and ${inMonth("created_at")}`),
    safe(d.query(`select a.category from board_items b join activities a on a.id = b.activity_id where b.user_id = $1 and ${inMonth("b.created_at")}`, p), [] as Record<string, any>[]),
  ]);
  const cats = new Map<string, number>();
  for (const c of [...triedActs.map((a) => a.category), ...savedCats.map((r) => r.category)]) cats.set(c, (cats.get(c) ?? 0) + 1);
  const top = [...cats].sort((x, y) => y[1] - x[1])[0]?.[0] as Category | undefined;
  return {
    month, label: monthLabel(month), firsts, newPlaces: triedActs.filter((a) => a.address).length, saved, nightsOut, friendPlans, posts,
    topArea: top ? CATEGORY_LABELS[top] : undefined, highlights: triedActs.slice(0, 6),
    empty: firsts + saved + nightsOut + friendPlans + posts === 0,
  };
}

/** On the first three days of a month, tell people their last month's recap is ready (once, and only if it has something in it). */
export async function recapNotice(userId: string, today: string): Promise<boolean> {
  if (Number(today.slice(8, 10)) > 3) return false;
  const month = shiftMonth(today.slice(0, 7), -1);
  // In January the whole year is the better thing to look back on.
  if (month.endsWith("-12")) {
    const year = month.slice(0, 4);
    const [any] = await (await db()).query("select 1 from reflections where user_id = $1 and created_at >= $2::date and created_at < $3::date limit 1", [userId, `${year}-01-01`, `${Number(year) + 1}-01-01`]);
    if (any) return notify(userId, { kind: "recap", title: `Your ${year} is ready`, body: "Your firsts, favourites and nights out, made for your story.", url: `/recap/${year}`, dedupe: `recap:${month}` });
  }
  const r = await recapFor(userId, month);
  if (r.empty) return false;
  const bits = [r.firsts && `${r.firsts} first${r.firsts === 1 ? "" : "s"}`, r.newPlaces && `${r.newPlaces} new place${r.newPlaces === 1 ? "" : "s"}`, r.saved && `${r.saved} saved`].filter(Boolean);
  return notify(userId, {
    kind: "recap", title: `Your ${r.label.split(" ")[0]} recap is ready`,
    body: bits.length ? `${bits.join(", ")}. See your month and share it if you like.` : "See your month and share it if you like.",
    url: `/recap?month=${month}`, dedupe: `recap:${month}`,
  });
}
