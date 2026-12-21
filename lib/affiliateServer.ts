// Server side of referral links: reads our IDs from environment variables, rewrites links,
// counts taps and adds up the numbers for Admin. See lib/affiliate.ts for the program list.
import { db, newId, now } from "./db";
import { AppError, missingTable } from "./errors";
import { PROGRAMS, parseHttpUrl, programById, programFor, type Program, type ProgramId } from "./affiliate";

/** The configured value for a program: a link template containing {url}, or query parameters. */
export function programValue(p: Program): string {
  return (process.env[p.env] ?? "").trim();
}

/** Programs that have an ID set in the environment. */
export function activePrograms(): ProgramId[] {
  return PROGRAMS.filter((p) => programValue(p)).map((p) => p.id);
}

/** Add our referral ID to a link. Unknown sites and programs without an ID come back unchanged. */
export function applyAffiliate(raw: string): { url: string; program?: ProgramId; affiliated: boolean } {
  const p = programFor(raw);
  if (!p) return { url: raw, affiliated: false };
  const value = programValue(p);
  if (!value) return { url: raw, program: p.id, affiliated: false };
  if (value.includes("{url}")) {
    const out = value.replace("{url}", encodeURIComponent(raw));
    // A broken template must never strand someone: only use it if it's a real web address.
    return parseHttpUrl(out) ? { url: out, program: p.id, affiliated: true } : { url: raw, program: p.id, affiliated: false };
  }
  const u = parseHttpUrl(raw)!;
  const params = new URLSearchParams(value.replace(/^[?&]/, ""));
  let added = false;
  params.forEach((v, k) => {
    if (k && v) {
      u.searchParams.set(k, v);
      added = true;
    }
  });
  return { url: u.toString(), program: p.id, affiliated: added };
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|discord|telegram|curl|wget|python|headless/i;

/** Count one tap. Never throws: a missing table or a hiccup must not stop the redirect. */
export async function recordClick(input: {
  url: string; program?: ProgramId; affiliated: boolean; src?: string | null; activityId?: string | null; userAgent?: string | null;
  /** The creator whose page or post the link was on (never the person who tapped). */
  creatorId?: string | null; postId?: string | null; linkIndex?: number | null;
}) {
  if (input.userAgent && BOT.test(input.userAgent)) return;
  const host = parseHttpUrl(input.url)?.hostname ?? "";
  const id = newId("clk");
  try {
    const d = await db();
    await d.query(
      "insert into outbound_clicks (id, day, program, host, src, activity_id, affiliated, created_at) values ($1, current_date, $2, $3, $4, $5, $6, $7)",
      [id, input.program ?? null, host.slice(0, 120), (input.src ?? "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || null, input.activityId?.slice(0, 64) ?? null, input.affiliated, now()],
    );
    // Creator columns arrived in migration 016: a separate update, so the tap itself is never lost.
    if (input.creatorId) {
      await d.query("update outbound_clicks set creator_id = $2, post_id = $3, link_index = $4 where id = $1", [id, input.creatorId, input.postId?.slice(0, 64) ?? null, input.linkIndex ?? null]);
    }
  } catch (e) {
    if (!missingTable(e)) console.warn("referral click not recorded", (e as Error).message);
  }
}

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

export interface ReferralStats {
  available: boolean;
  days: number;
  programs: { id: ProgramId; name: string; network: string; signup: string; setup: string; terms: string; env: string; active: boolean; clicks: number; estCents: number; paidCents: number }[];
  bySource: { src: string; clicks: number }[];
  totalClicks: number;
  estCents: number;
  paidCents: number;
  payouts: { id: string; program: string; month: string; amountCents: number; note: string }[];
}

export async function referralStats(adminId: string, days = 30): Promise<ReferralStats> {
  await requireAdmin(adminId);
  const active = new Set(activePrograms());
  const base = (clicks: Map<string, number>, paid: Map<string, number>) => PROGRAMS.map((p) => {
    const c = clicks.get(p.id) ?? 0;
    return { id: p.id, name: p.name, network: p.network, signup: p.signup, setup: p.setup, terms: p.terms, env: p.env, active: active.has(p.id), clicks: c, estCents: c * p.estCentsPerClick, paidCents: paid.get(p.id) ?? 0 };
  });
  try {
    const d = await db();
    const [byProgram, bySource, payouts] = await Promise.all([
      d.query("select program, count(*)::int n from outbound_clicks where affiliated and creator_id is null and day > current_date - $1::int group by program", [days]),
      d.query("select coalesce(src, 'other') src, count(*)::int n from outbound_clicks where program is not null and day > current_date - $1::int group by 1 order by 2 desc limit 12", [days]),
      d.query("select * from affiliate_payouts order by month desc, created_at desc limit 50"),
    ]);
    const clicks = new Map(byProgram.map((r) => [r.program as string, Number(r.n)]));
    const paid = new Map<string, number>();
    for (const r of payouts) paid.set(r.program, (paid.get(r.program) ?? 0) + Number(r.amount_cents));
    const programs = base(clicks, paid);
    return {
      available: true, days, programs,
      bySource: bySource.map((r) => ({ src: r.src, clicks: Number(r.n) })),
      totalClicks: programs.reduce((s, p) => s + p.clicks, 0),
      estCents: programs.reduce((s, p) => s + p.estCents, 0),
      paidCents: programs.reduce((s, p) => s + p.paidCents, 0),
      payouts: payouts.map((r) => ({ id: r.id, program: r.program, month: r.month, amountCents: Number(r.amount_cents), note: r.note })),
    };
  } catch (e) {
    if (!missingTable(e)) throw e;
    return { available: false, days, programs: base(new Map(), new Map()), bySource: [], totalClicks: 0, estCents: 0, paidCents: 0, payouts: [] };
  }
}

/** Admin records what a network actually paid (from its dashboard), so real income sits next to the estimate. */
export async function recordPayout(adminId: string, input: { program?: string; month?: string; amount?: number | string; note?: string }) {
  await requireAdmin(adminId);
  const p = programById(input.program);
  if (!p) throw new AppError(400, "Pick a program.");
  if (!/^\d{4}-\d{2}$/.test(String(input.month ?? ""))) throw new AppError(400, "Month should look like 2027-01.");
  const cents = Math.round(Number(input.amount) * 100);
  if (!Number.isFinite(cents) || cents < 0 || cents > 10_000_000) throw new AppError(400, "Enter the amount in dollars, like 12.50.");
  await (await db()).query("insert into affiliate_payouts (id, program, month, amount_cents, note, created_by, created_at) values ($1,$2,$3,$4,$5,$6,$7)", [
    newId("pay"), p.id, input.month, cents, String(input.note ?? "").trim().slice(0, 200), adminId, now(),
  ]);
  return referralStats(adminId);
}

export async function deletePayout(adminId: string, id: string) {
  await requireAdmin(adminId);
  await (await db()).query("delete from affiliate_payouts where id = $1", [id]);
  return referralStats(adminId);
}
