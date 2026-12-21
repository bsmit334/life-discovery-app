// Pilot feedback survey: "How would you feel if you could no longer use Lively?" (the
// standard product/market-fit question), how useful it is, and whether it got people to try
// something new. Answers are private to the person and to admins, who see totals and
// anonymous comments in Admin > Analytics.
import { db, newId } from "./db";
import { AppError } from "./errors";
import { missingTable } from "./trust";

export const MISS_OPTIONS = [
  { id: "very", label: "Very disappointed" },
  { id: "somewhat", label: "Somewhat disappointed" },
  { id: "not", label: "Not disappointed, I'd find other ways" },
] as const;
export const TRIED_OPTIONS = [
  { id: "yes", label: "Yes, I've tried something new" },
  { id: "planning", label: "Not yet, but I've planned something" },
  { id: "no", label: "No, not yet" },
] as const;

export type Miss = (typeof MISS_OPTIONS)[number]["id"];
export type TriedNew = (typeof TRIED_OPTIONS)[number]["id"];

/** Ask once someone has had a few days with the app (or logged a first), then again monthly. */
const ASK_AFTER_DAYS = 3;
const ASK_EVERY_DAYS = 30;

export interface SurveyStatus {
  available: boolean;
  due: boolean;
  lastAnsweredAt: string | null;
}

export async function surveyStatus(userId: string): Promise<SurveyStatus> {
  try {
    const d = await db();
    const [u] = await d.query("select role, is_demo, created_at from users where id = $1", [userId]);
    if (!u) throw new AppError(404, "Not found.");
    const [last] = await d.query("select created_at from pilot_surveys where user_id = $1 order by created_at desc limit 1", [userId]);
    const lastAt = last ? new Date(last.created_at).toISOString() : null;
    if (u.role !== "user" || u.is_demo) return { available: true, due: false, lastAnsweredAt: lastAt };
    const ageDays = (Date.now() - new Date(u.created_at).getTime()) / 864e5;
    const [{ n: tried }] = await d.query("select count(*)::int n from reflections where user_id = $1", [userId]);
    const settledIn = ageDays >= ASK_AFTER_DAYS || tried > 0;
    const due = settledIn && (!lastAt || Date.now() - new Date(lastAt).getTime() > ASK_EVERY_DAYS * 864e5);
    return { available: true, due, lastAnsweredAt: lastAt };
  } catch (e) {
    if (missingTable(e)) return { available: false, due: false, lastAnsweredAt: null };
    throw e;
  }
}

export interface SurveyInput {
  miss: string;
  usefulness: number;
  triedNew: string;
  mainBenefit?: string;
  improve?: string;
}

export async function submitSurvey(userId: string, input: SurveyInput) {
  if (!MISS_OPTIONS.some((o) => o.id === input.miss)) throw new AppError(400, "Please pick how you'd feel without Lively.");
  const usefulness = Math.round(Number(input.usefulness));
  if (!(usefulness >= 1 && usefulness <= 5)) throw new AppError(400, "Please rate how useful Lively has been.");
  if (!TRIED_OPTIONS.some((o) => o.id === input.triedNew)) throw new AppError(400, "Please say whether you've tried something new.");
  const clean = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1000) : "");
  const d = await db();
  try {
    const [recent] = await d.query("select 1 from pilot_surveys where user_id = $1 and created_at > now() - interval '1 day'", [userId]);
    if (recent) throw new AppError(429, "Thanks, we already have your answers from today.");
    await d.query(
      "insert into pilot_surveys (id, user_id, miss, usefulness, tried_new, main_benefit, improve) values ($1,$2,$3,$4,$5,$6,$7)",
      [newId("svy"), userId, input.miss, usefulness, input.triedNew, clean(input.mainBenefit), clean(input.improve)],
    );
  } catch (e) {
    if (missingTable(e)) throw new AppError(503, "The pilot survey isn't switched on yet.");
    throw e;
  }
  return { ok: true };
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Admin totals. Uses each real tester's latest answer in the window. Comments are anonymous. */
export async function surveyResults(days: number) {
  try {
    const d = await db();
    const latest = await d.query(
      `select distinct on (s.user_id) s.* from pilot_surveys s join users u on u.id = s.user_id
       where u.role = 'user' and not u.is_demo and s.created_at > now() - ($1 || ' days')::interval
       order by s.user_id, s.created_at desc`,
      [String(days)],
    );
    const n = latest.length;
    const count = (f: (r: Record<string, any>) => boolean) => latest.filter(f).length;
    const comments = latest
      .filter((r) => r.main_benefit || r.improve)
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
      .slice(0, 20)
      .map((r) => ({ at: new Date(r.created_at).toISOString(), miss: r.miss as Miss, benefit: r.main_benefit as string, improve: r.improve as string }));
    return {
      ready: true as const,
      responses: n,
      miss: MISS_OPTIONS.map((o) => ({ ...o, count: count((r) => r.miss === o.id), pct: pct(count((r) => r.miss === o.id), n) })),
      veryDisappointedPct: pct(count((r) => r.miss === "very"), n),
      avgUsefulness: n ? Math.round((latest.reduce((s, r) => s + Number(r.usefulness), 0) / n) * 10) / 10 : 0,
      usefulness: [1, 2, 3, 4, 5].map((v) => ({ value: v, count: count((r) => Number(r.usefulness) === v) })),
      tried: TRIED_OPTIONS.map((o) => ({ ...o, count: count((r) => r.tried_new === o.id), pct: pct(count((r) => r.tried_new === o.id), n) })),
      comments,
    };
  } catch (e) {
    if (missingTable(e)) return { ready: false as const };
    throw e;
  }
}

export type SurveyResults = Awaited<ReturnType<typeof surveyResults>>;
