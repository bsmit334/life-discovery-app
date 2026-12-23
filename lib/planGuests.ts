// Answers to a plan's invite link from friends who don't have an account: a first name and in, maybe or can't.
// Only people in the plan see the names. The public page shows how many are in, never who.
import crypto from "node:crypto";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cityToday } from "./dates";
import { respondToPlan } from "./friends";
import { checkText } from "./moderation";
import { notify } from "./notifications";

export type GuestStatus = "in" | "maybe" | "out";
export interface GuestAnswer { name: string; status: GuestStatus }
export interface PlanGuest extends GuestAnswer { id: string }

export const GUEST_COOKIE = "lively_guest";
export const GUEST_NAME_MAX = 24;
const MAX_GUESTS = 100;
const MAX_ALERTS_A_DAY = 10; // after this, answers wait in the app instead of buzzing the host's phone

export const newGuestKey = () => crypto.randomBytes(24).toString("base64url");
export const hashKey = (planId: string, key: string) => crypto.createHmac("sha256", key).update(`plan-guest|${planId}`).digest("hex");
export const validKey = (key?: string | null): key is string => !!key && /^[A-Za-z0-9_-]{32}$/.test(key);

/** A first name we're happy to show the host: short, one line, real letters, and nothing abusive or a link. */
export function cleanGuestName(raw: unknown): string {
  const name = String(raw ?? "").normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim();
  if (!name) throw new AppError(400, "Add your first name so they know who's coming.");
  if ([...name].length > GUEST_NAME_MAX) throw new AppError(400, `Keep your name to ${GUEST_NAME_MAX} letters or fewer.`);
  if (!/^\p{L}[\p{L}\p{M}' ’.-]*$/u.test(name) || /\.\S/.test(name)) throw new AppError(400, "Use letters only for your name.");
  if (checkText(name).action !== "ok") throw new AppError(400, "Please use your real first name.");
  return name;
}

async function openInvite(token: string) {
  const d = await db();
  const [p] = /^[a-z2-9]{6,16}$/.test(token)
    ? await d.query(
        `select p.id, p.owner_id, p.title, p.invite_code, to_char(p.plan_date, 'YYYY-MM-DD') as day from share_links s join group_plans p on p.id = s.target_id
          where s.token = $1 and s.kind = 'plan' and s.active`,
        [token],
      )
    : [];
  if (!p) throw new AppError(404, "This invite has been turned off. Ask your friend for a new link.");
  if (p.day && p.day < cityToday()) throw new AppError(400, "This plan has already happened.");
  return p as { id: string; owner_id: string; title: string; invite_code: string; day: string | null };
}

/** Save or change an answer. `key` is the random value in this device's cookie. */
export async function answerAsGuest(token: string, key: string, input: { name?: unknown; status?: unknown }): Promise<GuestAnswer> {
  if (!validKey(key)) throw new AppError(400, "Reload the page and try again.");
  const status = input.status as GuestStatus;
  if (!["in", "maybe", "out"].includes(status)) throw new AppError(400, "Pick in, maybe or can't.");
  const name = cleanGuestName(input.name);
  const p = await openInvite(token);
  try {
    const d = await db();
    const hash = hashKey(p.id, key);
    const res = await d.transaction(async (tx) => {
      // One answer at a time per plan, so the limit below can't be raced.
      await tx.query("select 1 from group_plans where id = $1 for update", [p.id]);
      const [before] = await tx.query("select * from plan_guests where plan_id = $1 and key_hash = $2", [p.id, hash]);
      if (before?.removed_at) throw new AppError(403, "The host has closed your answer to this plan.");
      if (before) {
        await tx.query("update plan_guests set name = $2, status = $3, updated_at = $4 where id = $1", [before.id, name, status, now()]);
        return { id: before.id as string, was: before.status as GuestStatus, today: 0 };
      }
      const [{ n, today }] = await tx.query("select count(*)::int as n, count(*) filter (where created_at > now() - interval '1 day')::int as today from plan_guests where plan_id = $1", [p.id]);
      if (n >= MAX_GUESTS) throw new AppError(400, "This invite is full. Message your friend directly.");
      const id = newId("pgs");
      await tx.query("insert into plan_guests (id, plan_id, key_hash, name, status, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)", [id, p.id, hash, name, status, now()]);
      return { id, was: undefined, today: today as number };
    });
    if (status === "in" && res.was !== "in") {
      await notify(p.owner_id, { kind: "plan_rsvp", title: `${name} is in: ${p.title}`, body: "They answered from your invite link.", url: `/plan/${p.id}`, dedupe: `guest:${res.id}`, push: res.today < MAX_ALERTS_A_DAY });
    }
    return { name, status };
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** Take an answer back completely, from the device that gave it. */
export async function withdrawGuest(planId: string, key: string | undefined) {
  if (!validKey(key)) return;
  await (await db()).query("delete from plan_guests where plan_id = $1 and key_hash = $2 and removed_at is null", [planId, hashKey(planId, key)]).catch((e) => { if (!missingTable(e)) throw e; });
}

export async function withdrawFromInvite(token: string, key: string | undefined) {
  await withdrawGuest((await openInvite(token)).id, key);
}

/** A member answers from the same page. Anything they said before joining is replaced, so they're never counted twice. */
export async function answerAsMember(userId: string, token: string, status: GuestStatus, key?: string) {
  const p = await openInvite(token);
  await respondToPlan(userId, p.id, status, p.invite_code);
  await withdrawGuest(p.id, key);
  return { status };
}

/** What this device answered, or null. "available" is false until supabase/036 has run. */
export async function guestAnswer(planId: string, key?: string): Promise<{ available: boolean; answer: GuestAnswer | null }> {
  try {
    const [r] = await (await db()).query("select name, status, removed_at from plan_guests where plan_id = $1 and key_hash = $2", [planId, validKey(key) ? hashKey(planId, key) : ""]);
    return { available: true, answer: r && !r.removed_at ? { name: r.name, status: r.status } : null };
  } catch (e) {
    if (missingTable(e)) return { available: false, answer: null };
    throw e;
  }
}

/** How many people without an account are in. */
export async function guestsIn(planId: string): Promise<number> {
  try {
    const [r] = await (await db()).query("select count(*)::int as n from plan_guests where plan_id = $1 and status = 'in' and removed_at is null", [planId]);
    return r.n;
  } catch (e) {
    if (missingTable(e)) return 0;
    throw e;
  }
}

/** Names and answers, for people in the plan only. */
export async function listGuests(planId: string, viewerId: string): Promise<PlanGuest[]> {
  const d = await db();
  const [m] = await d.query("select 1 from plan_members where plan_id = $1 and user_id = $2", [planId, viewerId]);
  if (!m) return [];
  try {
    const rows = await d.query(
      `select id, name, status from plan_guests where plan_id = $1 and removed_at is null
        order by case status when 'in' then 0 when 'maybe' then 1 else 2 end, created_at`,
      [planId],
    );
    return rows.map((r) => ({ id: r.id, name: r.name, status: r.status }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** The person who made the plan can take someone off. That device can't answer this plan again. */
export async function removeGuest(ownerId: string, planId: string, guestId: string): Promise<PlanGuest[]> {
  const rows = await (await db()).query(
    `update plan_guests g set removed_at = $4, name = '' from group_plans p
      where g.id = $1 and g.plan_id = $2 and p.id = g.plan_id and p.owner_id = $3 returning g.id`,
    [guestId, planId, ownerId, now()],
  );
  if (!rows.length) throw new AppError(404, "Not found.");
  return listGuests(planId, ownerId);
}

/** Runs with the daily refresh. */
export async function clearOldGuests() {
  await (await db()).query(
    `delete from plan_guests g using group_plans p where p.id = g.plan_id
      and (p.plan_date < current_date - 30 or (p.plan_date is null and g.updated_at < now() - interval '180 days'))`,
  ).catch((e) => { if (!missingTable(e)) console.error("clearOldGuests failed", e); });
}
