// Any address as a spot on a night out: a friend's apartment, a hall, a restaurant we don't list.
// The address lives in its own table and is only ever read here, like lib/planHome.ts, so it can't end
// up on the public invite, the poster, a shared card or a notification.
//
// A public place shows its address to everyone in the plan. Someone's home shows it to the person who
// added it, whoever made the plan, friends that person invited, and anyone they say yes to. Someone
// who said they can't make it doesn't see it.
import { db, now, type Row, type Tx } from "./db";
import { AppError, missingTable } from "./errors";
import { notBlockedSql } from "./going";
import type { SpotAddress } from "./nightKinds";
import { looksLikeAddress, withUnit, type OwnSpot } from "./ownPlace";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const ids = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? JSON.parse(v) : []);
export type Pin = { lat: number; lng: number } | null;

/** Whether spots can have addresses yet. */
export async function customOn(): Promise<boolean> {
  try {
    await (await db()).query("select 1 from plan_spots limit 1");
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** What was typed, tidied. A home's name never carries its address, because names travel in alerts. */
export function cleanSpot(input: { title?: unknown; address?: unknown; unit?: unknown; detail?: unknown; home?: unknown }, adder: string): OwnSpot {
  const home = input.home === true;
  let title = clean(input.title, 80);
  // A home address typed into the name box is still an address.
  const address = clean(input.address, 160) || (home && looksLikeAddress(title) ? title : "");
  if (address && address.length < 5) throw new AppError(400, "Add the full address.");
  if (!address && (clean(input.unit, 40) || clean(input.detail, 200))) throw new AppError(400, "Add the street address too.");
  const street = address.split(",")[0].toLowerCase();
  if (home && address && (!title || title.toLowerCase().includes(street))) title = `${adder}'s place`;
  if (!title) title = address.split(",")[0].slice(0, 80);
  if (!title) throw new AppError(400, "Give the spot a name or an address.");
  return { title, address, unit: address ? clean(input.unit, 40) : "", detail: address ? clean(input.detail, 200) : "", home };
}

/** Save, change or (with no address) remove a spot's address. Who can see it is kept. */
export async function writeSpot(tx: Tx, optionId: string, userId: string, s: OwnSpot, pin: Pin) {
  if (!s.address) {
    await tx.query("delete from plan_spots where option_id = $1", [optionId]);
    return;
  }
  // A home never has a pin: we don't look its address up anywhere.
  const at = s.home ? null : pin;
  await tx.query(
    `insert into plan_spots (option_id, user_id, address, unit, detail, home, lat, lng, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     on conflict (option_id) do update set address = excluded.address, unit = excluded.unit, detail = excluded.detail, home = excluded.home, lat = excluded.lat, lng = excluded.lng, updated_at = excluded.updated_at`,
    [optionId, userId, s.address, s.unit, s.detail, s.home, at?.lat ?? null, at?.lng ?? null, now()],
  );
}

export interface SeenSpot { own: SpotAddress; address?: string; lat?: number; lng?: number }

/** The addresses on a plan, as one member may see them. Null until supabase/041 has run. */
export async function spotsFor(planId: string, viewerId: string): Promise<Map<string, SeenSpot> | null> {
  const d = await db();
  let rows: Row[];
  try {
    rows = await d.query(
      `select ps.*, g.owner_id, me.status as my_status, me.invited_by as my_inviter, them.user_id as adder_in, ${notBlockedSql("$2", "ps.user_id")} as ok
         from plan_spots ps join plan_options o on o.id = ps.option_id join plan_stops s on s.id = o.stop_id join group_plans g on g.id = s.plan_id
         join plan_members me on me.plan_id = g.id and me.user_id = $2
         left join plan_members them on them.plan_id = g.id and them.user_id = ps.user_id
        where s.plan_id = $1`,
      [planId, viewerId],
    );
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
  const out = new Map<string, SeenSpot>();
  const mineHome = rows.some((r) => r.home && r.user_id === viewerId);
  const people = mineHome
    ? await d.query(
      `select u.id, u.username, u.name from plan_members m join group_plans g on g.id = m.plan_id join users u on u.id = m.user_id
        where m.plan_id = $1 and m.user_id <> $2 and m.user_id <> g.owner_id and m.status <> 'out' and m.invited_by is distinct from $2 and ${notBlockedSql("$2", "u.id")} order by m.created_at`,
      [planId, viewerId])
    : [];
  for (const r of rows) {
    const canEdit = r.user_id === viewerId;
    const shown = ids(r.shown);
    const may = canEdit || !r.home || (r.ok && r.adder_in && r.my_status !== "out" && (r.owner_id === viewerId || r.my_inviter === r.user_id || shown.includes(viewerId)));
    const others = canEdit && r.home ? people.map((p) => ({ username: p.username as string, name: p.name as string, shown: shown.includes(p.id) })) : [];
    out.set(r.option_id, may
      ? { own: { home: r.home, address: r.address, unit: r.unit || undefined, detail: r.detail || undefined, canEdit, others }, address: withUnit(r.address, r.unit), lat: r.lat ?? undefined, lng: r.lng ?? undefined }
      : { own: { home: true, canEdit: false, others: [] } });
  }
  return out;
}

/** Whoever added a home says yes (or changes their mind) for one person, or for everyone in the plan now. */
export async function showSpot(tx: Tx, planId: string, userId: string, optionId: string, who: unknown, on: boolean) {
  const [s] = await tx.query("select user_id, shown from plan_spots where option_id = $1", [optionId]);
  if (!s || s.user_id !== userId) throw new AppError(403, "Only the person who added it can choose who sees the address.");
  const all = who === "everyone";
  const picked = (await tx.query(
    `select u.id from plan_members m join users u on u.id = m.user_id where m.plan_id = $1 and m.user_id <> $2 and ${notBlockedSql("$2", "u.id")} and ${all ? "m.status <> 'out'" : "u.username = $3"}`,
    all ? [planId, userId] : [planId, userId, String(who ?? "")])).map((r) => r.id as string);
  if (!picked.length) throw new AppError(404, "They aren't in this plan.");
  const next = [...ids(s.shown).filter((x) => !picked.includes(x)), ...(on ? picked : [])];
  await tx.query("update plan_spots set shown = $2::jsonb where option_id = $1", [optionId, JSON.stringify(next)]);
}

/** Runs with the daily refresh: nobody needs the address a week after the night. */
export async function clearOldSpots() {
  await (await db()).query(
    `delete from plan_spots ps using plan_options o, plan_stops s, group_plans p where o.id = ps.option_id and s.id = o.stop_id and p.id = s.plan_id
      and (p.plan_date < current_date - 7 or (p.plan_date is null and ps.updated_at < now() - interval '60 days'))`,
  ).catch((e) => { if (!missingTable(e)) console.error("clearOldSpots failed", e); });
}
