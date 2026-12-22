// Limits on sign-in, sign-up and public forms, so nobody can guess passwords or flood us by script.
// Keys are one-way hashes of what's being limited, and rows are deleted once they expire (a day at most).
import crypto from "node:crypto";
import { db } from "./db";
import { AppError, missingTable } from "./errors";

/** The visitor's address. Vercel sets these headers itself and drops any the visitor sends. */
export function clientIp(req: Request): string {
  return (req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "local").trim();
}

const PEPPER = process.env.CRON_SECRET || process.env.DATABASE_URL || "local";
const keyOf = (name: string, who: string) => crypto.createHmac("sha256", PEPPER).update(`${name}|${who.toLowerCase()}`).digest("hex");

/** Count one attempt and refuse once there have been more than `max` in `minutes`. */
export async function limit(name: string, who: string, max: number, minutes: number, message = "Too many tries. Wait a few minutes and try again.") {
  if (minutes > 1440) throw new Error("Limits last a day at most.");
  let count = 0;
  try {
    const d = await db();
    const [r] = await d.query(
      `insert into rate_limits (key, count, resets_at) values ($1, 1, now() + $2 * interval '1 minute')
       on conflict (key) do update set
         count = case when rate_limits.resets_at < now() then 1 else rate_limits.count + 1 end,
         resets_at = case when rate_limits.resets_at < now() then excluded.resets_at else rate_limits.resets_at end
       returning count`,
      [keyOf(name, who), minutes],
    );
    count = r.count;
    if (Math.random() < 0.05) await d.query("delete from rate_limits where resets_at < now()");
  } catch (e) {
    if (missingTable(e)) return; // before supabase/025
    throw e;
  }
  if (count > max) throw new AppError(429, message);
}

/** Delete counts that have run out. Also runs with the daily event refresh, so none linger on a quiet day. */
export async function clearExpiredLimits() {
  await (await db()).query("delete from rate_limits where resets_at < now()").catch(() => {});
}

/** Forget the count, for example after signing in successfully. */
export async function clearLimit(name: string, who: string) {
  await (await db()).query("delete from rate_limits where key = $1", [keyOf(name, who)]).catch(() => {});
}
