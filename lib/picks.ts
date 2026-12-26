// Lively Picks: free cards Lively chooses by hand (a great new spot, a hidden gem) and mixes into
// Home and Explore, about two in every ten cards. Nobody pays for a Pick, so it is never labelled
// Sponsored; it carries a "Lively Pick" badge instead. Picks sit at their own positions (6, 16, ...)
// so they never take a Sponsored slot (3, 13, ...). Guests see them too. Behind the lively_picks
// switch, which starts OFF.
import { TODAY_SQL, cityToday } from "./dates";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { flagOn } from "./flags";
import { getActivity } from "./services";
import type { Recommendation } from "./recommend";

export const PICK_LABEL = "Lively Pick";
/** Positions in the organic list where picks go: 6, 11, 16, 21... (about 2 in 10). */
export const PICK_POSITIONS = (n: number) => {
  const out: number[] = [];
  for (let i = 6; i < n; i += 5) out.push(i);
  return out;
};

export interface LivelyPick { id: string; activityId: string; activityTitle?: string; city: string | null; note: string; startsOn: string | null; endsOn: string | null; createdAt: string }

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
const toPick = (r: Record<string, any>): LivelyPick => ({
  id: r.id, activityId: r.activity_id, activityTitle: r.title ?? undefined, city: r.city ?? null, note: r.note ?? "",
  startsOn: day(r.starts_on), endsOn: day(r.ends_on), createdAt: new Date(r.created_at).toISOString(),
});
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

async function livePicks(city: string): Promise<LivelyPick[]> {
  if (!(await flagOn("lively_picks"))) return [];
  try {
    const rows = await (await db()).query(
      `select * from lively_picks where (starts_on is null or starts_on <= ${TODAY_SQL}) and (ends_on is null or ends_on >= ${TODAY_SQL})
         and (city is null or city = $1)`,
      [city],
    );
    return rows.map(toPick);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Put picks into a list at their own positions. Picks already in the list move to the pick spot. */
export function interleavePicks<T extends { activity: { id: string } }>(organic: T[], picks: T[]): T[] {
  const ids = new Set(picks.map((p) => p.activity.id));
  const out = organic.filter((r) => !ids.has(r.activity.id));
  const spots = PICK_POSITIONS(out.length);
  picks.slice(0, spots.length).forEach((p, k) => out.splice(spots[k], 0, p));
  return out;
}

/** Home and Explore: add Lively Picks. Call before withFeatured so Sponsored slots stay at 3, 13... */
export async function withPicks(recs: Recommendation[], viewerId: string, city: string): Promise<Recommendation[]> {
  const live = await livePicks(city);
  if (!live.length) return recs;
  const seed = viewerId + cityToday();
  const picked: Recommendation[] = [];
  for (const p of live.sort((a, b) => hash(seed + a.id) - hash(seed + b.id))) {
    const a = await getActivity(p.activityId, viewerId);
    if (!a || a.status !== "published") continue;
    picked.push({ activity: a, score: 0, slot: "familiar", reasons: p.note ? [p.note] : [], pick: { note: p.note } });
  }
  return picked.length ? interleavePicks(recs, picked) : recs;
}

// ---------- admin ----------

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

export async function adminPicks(adminId: string): Promise<{ available: boolean; picks: LivelyPick[] }> {
  await requireAdmin(adminId);
  try {
    const rows = await (await db()).query("select p.*, a.title from lively_picks p left join activities a on a.id = p.activity_id order by p.created_at desc limit 100");
    return { available: true, picks: rows.map(toPick) };
  } catch (e) {
    if (missingTable(e)) return { available: false, picks: [] };
    throw e;
  }
}

export async function addPick(adminId: string, input: { activityId?: string; city?: string; note?: string; startsOn?: string; endsOn?: string }): Promise<LivelyPick> {
  await requireAdmin(adminId);
  const id = String(input.activityId ?? "").trim().replace(/^.*\/activity\//, "").replace(/[?#].*$/, "");
  const a = id ? await getActivity(id, adminId) : null;
  if (!a || a.status !== "published") throw new AppError(400, "Paste a published listing id or its /activity/ link.");
  const d = (v?: string) => (v && DATE.test(v) ? v : null);
  try {
    const [r] = await (await db()).query(
      "insert into lively_picks (id, activity_id, city, note, starts_on, ends_on, created_by, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *",
      [newId("pick"), a.id, String(input.city ?? "").trim().slice(0, 40) || null, String(input.note ?? "").trim().slice(0, 120), d(input.startsOn), d(input.endsOn), adminId, now()],
    );
    return { ...toPick(r), activityTitle: a.title };
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

export async function removePick(adminId: string, id: string) {
  await requireAdmin(adminId);
  await (await db()).query("delete from lively_picks where id = $1", [id]);
}
