// The stored side of asking someone out: small reads other parts of the app need, export and clean-up.
// Only the database is imported here, so anything can use it. lib/dateAsk.ts has the feature itself.
import { db, type Row, type Tx } from "./db";
import { missingTable } from "./errors";

export type AskState = "waiting" | "yes" | "later" | "no" | "off";

export const askTitle = (toName: string) => (toName ? `Want to go out, ${toName}?` : "Want to go out?");

/** False until supabase/047 has run. Checked first, because a failed query would end a transaction. */
export const asksOn = async (d: Tx) => !!(await d.query("select to_regclass('date_asks') as t"))[0]?.t;

/** The invite behind a plan, or null when the plan isn't a date. */
export async function askRow(d: Tx, planId: string): Promise<Row | null> {
  if (!(await asksOn(d))) return null;
  return (await d.query("select * from date_asks where plan_id = $1", [planId]))[0] ?? null;
}

/** Which of these plans are dates, and where each one stands. */
export async function askStates(d: Tx, planIds: string[]): Promise<Map<string, AskState>> {
  if (!planIds.length || !(await asksOn(d))) return new Map();
  const rows = await d.query("select plan_id, status from date_asks where plan_id = any($1::text[])", [planIds]);
  return new Map(rows.map((r) => [r.plan_id as string, r.status as AskState]));
}

/** For "Download my data": invites you sent, and your own answers. */
export async function exportAsks(userId: string) {
  const d = await db();
  if (!(await asksOn(d))) return { sent: [], answered: [] };
  return {
    sent: await d.query("select a.to_name, a.ideas, a.days, a.time_text, a.status, a.created_at from date_asks a join group_plans p on p.id = a.plan_id where p.owner_id = $1", [userId]),
    answered: await d.query("select status, answered_at from date_asks where by_user = $1", [userId]),
  };
}

/** Forget who was asked and who answered, once the date is well past. Runs with the daily refresh. */
export async function clearOldAsks() {
  try {
    await (await db()).query(
      `with old as (
         update date_asks a set to_name = '', name = '', by_key = null from group_plans p
          where p.id = a.plan_id and (a.to_name <> '' or a.name <> '' or a.by_key is not null)
            and (p.plan_date < current_date - 30 or (p.plan_date is null and a.created_at < now() - interval '180 days'))
          returning a.plan_id)
       update group_plans set title = 'A date', note = '' where id in (select plan_id from old)`,
    );
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/** Someone deleting their account takes their name off dates they said yes to. */
export async function forgetAnswers(tx: Tx, userId: string) {
  if (!(await asksOn(tx))) return;
  await tx.query("update group_plans set title = 'A date' where id in (select plan_id from date_asks where by_user = $1)", [userId]);
  await tx.query("update date_asks set name = '', to_name = '' where by_user = $1", [userId]);
}
