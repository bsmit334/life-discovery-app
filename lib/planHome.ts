// A plan at someone's home. The address lives in its own table and is only ever read here, so it can't
// end up on the public invite, the poster, a shared card or a notification.
//
// Who sees it: the host, friends the host invited, and anyone else the host says yes to. Someone who
// joined from a link (or was invited by another guest) waits for that yes. Someone who said they
// can't make it doesn't see it.
import { db, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notBlockedSql } from "./going";

export interface HomeGuest { username: string; name: string; shown: boolean }
export interface PlanHome {
  /** False until supabase/037 has run. */
  available: boolean;
  host: boolean;
  /** An address has been added, whether or not this person may see it. */
  added: boolean;
  address?: string;
  detail?: string;
  /** Host only: people in the plan who need the host's yes, and whether they have it. */
  others: HomeGuest[];
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const ids = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? JSON.parse(v) : []);

/** Whether addresses can be saved yet. */
export async function homesOn(): Promise<boolean> {
  try {
    await (await db()).query("select 1 from plan_homes limit 1");
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** What this person may know about where a plan is. Null when they aren't in the plan. */
export async function planHome(planId: string, viewerId: string): Promise<PlanHome | null> {
  const d = await db();
  const [p] = await d.query(
    `select g.owner_id, m.status, m.invited_by, ${notBlockedSql("$2", "g.owner_id")} as ok from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $2 where g.id = $1`,
    [planId, viewerId],
  );
  if (!p) return null;
  const host = p.owner_id === viewerId;
  let row;
  try {
    [row] = await d.query("select * from plan_homes where plan_id = $1", [planId]);
  } catch (e) {
    if (missingTable(e)) return { available: false, host, added: false, others: [] };
    throw e;
  }
  const base = { available: true, host, added: !!row, others: [] as HomeGuest[] };
  if (!row) return base;
  const shown = ids(row.shown);
  const may = host || (p.ok && p.status !== "out" && (p.invited_by === p.owner_id || shown.includes(viewerId)));
  if (!may) return base;
  if (host) {
    const waiting = await d.query(
      `select u.id, u.username, u.name from plan_members m join users u on u.id = m.user_id
        where m.plan_id = $1 and m.user_id <> $2 and m.status <> 'out' and m.invited_by is distinct from $2 and ${notBlockedSql("$2", "u.id")} order by m.created_at`,
      [planId, viewerId],
    );
    base.others = waiting.map((w) => ({ username: w.username, name: w.name, shown: shown.includes(w.id) }));
  }
  return { ...base, address: row.address, detail: row.detail };
}

async function asHost<T>(userId: string, planId: string, fn: (tx: Tx) => Promise<T>): Promise<PlanHome> {
  try {
    await (await db()).transaction(async (tx) => {
      const [p] = await tx.query("select owner_id from group_plans where id = $1 for update", [planId]);
      if (!p || p.owner_id !== userId) throw new AppError(404, "Plan not found.");
      await fn(tx);
    });
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  return (await planHome(planId, userId))!;
}

/** Add, change or (with an empty address) remove the address. */
export async function saveHome(userId: string, planId: string, input: { address?: unknown; detail?: unknown }): Promise<PlanHome> {
  const address = clean(input.address, 160);
  if (address && address.length < 5) throw new AppError(400, "Add the full address.");
  return asHost(userId, planId, (tx) => address
    ? tx.query(
      "insert into plan_homes (plan_id, address, detail, updated_at) values ($1,$2,$3,$4) on conflict (plan_id) do update set address = excluded.address, detail = excluded.detail, updated_at = excluded.updated_at",
      [planId, address, clean(input.detail, 200), now()])
    : tx.query("delete from plan_homes where plan_id = $1", [planId]));
}

/** The host says yes (or changes their mind) for someone they didn't invite themselves. */
export async function showHome(userId: string, planId: string, username: unknown, on: boolean): Promise<PlanHome> {
  return asHost(userId, planId, async (tx) => {
    const [m] = await tx.query("select u.id from plan_members m join users u on u.id = m.user_id where m.plan_id = $1 and u.username = $2", [planId, String(username ?? "")]);
    if (!m) throw new AppError(404, "They aren't in this plan.");
    const [h] = await tx.query("select shown from plan_homes where plan_id = $1", [planId]);
    if (!h) throw new AppError(400, "Add the address first.");
    const next = [...ids(h.shown).filter((x) => x !== m.id), ...(on ? [m.id as string] : [])];
    await tx.query("update plan_homes set shown = $2::jsonb where plan_id = $1", [planId, JSON.stringify(next)]);
  });
}

/** Runs with the daily refresh: nobody needs the address a week after the party. */
export async function clearOldHomes() {
  await (await db()).query(
    `delete from plan_homes h using group_plans p where p.id = h.plan_id
      and (p.plan_date < current_date - 7 or (p.plan_date is null and h.updated_at < now() - interval '60 days'))`,
  ).catch((e) => { if (!missingTable(e)) console.error("clearOldHomes failed", e); });
}
