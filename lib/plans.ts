// Career roadmaps and Life Board vision and goals. Private to each user: every function takes the
// acting userId and only ever reads or writes that user's rows.
// Online these tables arrive with supabase/007_plans_goals.sql. Until that runs, reads report
// available: false so the app can keep plans on the device instead of failing.
import { db, newId, now } from "./db";
import { AppError } from "./errors";
import { careerById } from "./careers/data";
import { allKeys, type PlanState } from "./careers/roadmap";
import { hustleByPlanId, hustleKeys } from "./hustles";
import { programByPlanId, programKeys } from "./programs";
import { OWN_PLAN_PREFIX, ownKeys, ownHref, ownWeeks, type OwnProgram } from "./ownKinds";

const missingTable = (e: unknown) => /does not exist|undefined_table|42P01/i.test(String((e as { message?: string; code?: string })?.message ?? "") + String((e as { code?: string })?.code ?? ""));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const cleanDate = (v: unknown) => (typeof v === "string" && DATE.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// ---------- career roadmaps ----------

export type StoredPlan = PlanState & {
  started: string;
  /** For a fitness plan you wrote yourself ("own-<id>"): what the Life Board needs to show it. */
  own?: { title: string; href: string; done: number; total: number; week: number; weeks: number; next: string | null };
};

/** Your own fitness plans, by plan id. Empty until their table exists. */
async function ownPlans(userId: string, id?: string): Promise<Map<string, { title: string; href: string; data: OwnProgram }>> {
  try {
    const rows = await (await db()).query(`select id, title, data from own_guides where user_id = $1 and kind = 'program'${id ? " and id = $2" : ""}`, id ? [userId, id] : [userId]);
    return new Map(rows.map((r) => [`${OWN_PLAN_PREFIX}${r.id}`, { title: r.title, href: ownHref({ id: r.id, kind: "program" }), data: typeof r.data === "string" ? JSON.parse(r.data) : r.data }]));
  } catch (e) {
    if (missingTable(e)) return new Map();
    throw e;
  }
}
function ownView(p: { title: string; href: string; data: OwnProgram }, done: string[]): StoredPlan["own"] {
  const days = ownWeeks(p.data).flatMap((w) => w.days.map((d) => ({ ...d, week: w.n })));
  const next = days.find((d) => !done.includes(d.key));
  return { title: p.title, href: p.href, done: days.filter((d) => done.includes(d.key)).length, total: days.length, week: next?.week ?? p.data.weeks, weeks: p.data.weeks, next: next?.title ?? null };
}

const toPlan = (r: Record<string, any>): StoredPlan => ({
  specialtyId: r.specialty_id ?? null,
  targetDate: r.target_date ?? null,
  done: Array.isArray(r.done) ? r.done : typeof r.done === "string" ? JSON.parse(r.done) : [],
  notes: r.notes ?? "",
  started: new Date(r.started_at).toISOString(),
});

export async function listCareerPlans(userId: string): Promise<{ available: boolean; plans: Record<string, StoredPlan> }> {
  try {
    const rows = await (await db()).query("select * from career_plans where user_id = $1 order by updated_at desc", [userId]);
    const own = rows.some((r) => r.career_id.startsWith(OWN_PLAN_PREFIX)) ? await ownPlans(userId) : new Map();
    return {
      available: true,
      plans: Object.fromEntries(rows.filter((r) => careerById(r.career_id) || hustleByPlanId(r.career_id) || programByPlanId(r.career_id) || own.has(r.career_id)).map((r) => {
        const p = toPlan(r), mine = own.get(r.career_id);
        return [r.career_id, mine ? { ...p, own: ownView(mine, p.done) } : p];
      })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, plans: {} };
    throw e;
  }
}

export async function saveCareerPlan(userId: string, careerId: string, input: Partial<StoredPlan>): Promise<StoredPlan> {
  // A plan is a career roadmap (bare career id), a side hustle ("hustle-<id>"), a training program ("program-<id>"),
  // or a fitness plan they wrote themselves ("own-<id>").
  const c = careerById(careerId);
  const h = c ? undefined : hustleByPlanId(careerId);
  const t = c || h ? undefined : programByPlanId(careerId);
  const mine = !c && !h && !t && careerId.startsWith(OWN_PLAN_PREFIX) ? (await ownPlans(userId, careerId.slice(OWN_PLAN_PREFIX.length))).get(careerId) : undefined;
  if (!c && !h && !t && !mine) throw new AppError(404, "That roadmap doesn't exist.");
  const specialtyId = c && input.specialtyId && c.specialties?.some((s) => s.id === input.specialtyId) ? input.specialtyId : null;
  // Keep only keys that belong to this roadmap (any type), so the list can't grow without limit.
  const valid = new Set(c ? [...allKeys(c, null), ...(c.specialties ?? []).map((s) => `spec-${s.id}`)] : h ? hustleKeys(h) : mine ? ownKeys(mine.data) : programKeys(t!));
  const done = [...new Set((Array.isArray(input.done) ? input.done : []).filter((k): k is string => typeof k === "string" && valid.has(k)))];
  const started = input.started && !Number.isNaN(Date.parse(input.started)) ? input.started : now();
  try {
    const [r] = await (await db()).query(
      `insert into career_plans (user_id, career_id, specialty_id, target_date, done, notes, started_at, updated_at)
       values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
       on conflict (user_id, career_id) do update set specialty_id = excluded.specialty_id, target_date = excluded.target_date,
         done = excluded.done, notes = excluded.notes, updated_at = excluded.updated_at
       returning *`,
      [userId, careerId, specialtyId, cleanDate(input.targetDate), JSON.stringify(done), text(input.notes, 2000), started, now()],
    );
    return toPlan(r);
  } catch (e) {
    if (missingTable(e)) throw new AppError(503, "Saving plans to your account isn't switched on yet.");
    throw e;
  }
}

export async function deleteCareerPlan(userId: string, careerId: string) {
  try {
    await (await db()).query("delete from career_plans where user_id = $1 and career_id = $2", [userId, careerId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

// ---------- vision and goals ----------

export const GOAL_KINDS = ["vision", "short", "long", "inspiration"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

/** Life areas for the vision board. Plain words, no icons. */
export const LIFE_AREAS = [
  { id: "career", label: "Career and work" },
  { id: "money", label: "Money" },
  { id: "health", label: "Health and fitness" },
  { id: "relationships", label: "Friends, family and love" },
  { id: "home", label: "Home and where I live" },
  { id: "learning", label: "Learning and skills" },
  { id: "adventure", label: "Travel and adventure" },
  { id: "fun", label: "Fun and hobbies" },
  { id: "community", label: "Giving back" },
] as const;

export interface Goal {
  id: string;
  kind: GoalKind;
  area: string;
  title: string;
  detail: string;
  url: string | null;
  targetDate: string | null;
  done: boolean;
  createdAt: string;
}

const toGoal = (r: Record<string, any>): Goal => ({
  id: r.id, kind: r.kind, area: r.area, title: r.title, detail: r.detail, url: r.url ?? null,
  targetDate: r.target_date ?? null, done: !!r.done, createdAt: new Date(r.created_at).toISOString(),
});

function cleanGoal(input: Record<string, unknown>, partial: boolean) {
  const out: Partial<Omit<Goal, "id" | "createdAt">> = {};
  if (!partial || input.kind !== undefined) {
    if (!GOAL_KINDS.includes(input.kind as GoalKind)) throw new AppError(400, "Pick a goal type.");
    out.kind = input.kind as GoalKind;
  }
  if (!partial || input.title !== undefined) {
    out.title = text(input.title, 160);
    if (!out.title) throw new AppError(400, "Write a few words first.");
  }
  if (!partial || input.area !== undefined) out.area = LIFE_AREAS.some((a) => a.id === input.area) ? String(input.area) : "";
  if (!partial || input.detail !== undefined) out.detail = text(input.detail, 2000);
  if (!partial || input.url !== undefined) {
    const u = text(input.url, 500);
    if (u && !/^https?:\/\/\S+$/i.test(u)) throw new AppError(400, "Links need to start with http:// or https://");
    out.url = u || null;
  }
  if (!partial || input.targetDate !== undefined) out.targetDate = cleanDate(input.targetDate);
  if (input.done !== undefined) out.done = !!input.done;
  return out;
}

export async function listGoals(userId: string): Promise<{ available: boolean; goals: Goal[] }> {
  try {
    const rows = await (await db()).query("select * from life_goals where user_id = $1 order by created_at", [userId]);
    return { available: true, goals: rows.map(toGoal) };
  } catch (e) {
    if (missingTable(e)) return { available: false, goals: [] };
    throw e;
  }
}

export async function addGoal(userId: string, input: Record<string, unknown>): Promise<Goal> {
  const g = cleanGoal(input, false);
  const d = await db();
  try {
    const [{ n }] = await d.query("select count(*)::int as n from life_goals where user_id = $1", [userId]);
    if (n >= 300) throw new AppError(400, "That's a lot of goals. Clear a few finished ones first.");
    const [r] = await d.query(
      "insert into life_goals (id,user_id,kind,area,title,detail,url,target_date,done,created_at,updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,false,$9,$9) returning *",
      [newId("goal"), userId, g.kind, g.area, g.title, g.detail, g.url, g.targetDate, now()],
    );
    return toGoal(r);
  } catch (e) {
    if (missingTable(e)) throw new AppError(503, "Goals aren't switched on yet.");
    throw e;
  }
}

export async function updateGoal(userId: string, id: string, input: Record<string, unknown>): Promise<Goal> {
  const g = cleanGoal(input, true);
  const cols: Record<string, unknown> = { kind: g.kind, area: g.area, title: g.title, detail: g.detail, url: g.url, target_date: g.targetDate, done: g.done };
  const set = Object.entries(cols).filter(([, v]) => v !== undefined);
  const params: unknown[] = [id, userId, now(), ...set.map(([, v]) => v)];
  const sql = `update life_goals set updated_at = $3${set.map(([k], i) => `, ${k} = $${i + 4}`).join("")} where id = $1 and user_id = $2 returning *`;
  const [r] = await (await db()).query(sql, params);
  if (!r) throw new AppError(404, "Not found.");
  return toGoal(r);
}

export async function deleteGoal(userId: string, id: string) {
  const rows = await (await db()).query("delete from life_goals where id = $1 and user_id = $2 returning id", [id, userId]);
  if (!rows.length) throw new AppError(404, "Not found.");
}

/** For the "download my data" export. */
export async function exportPlansAndGoals(userId: string) {
  const [p, g] = await Promise.all([listCareerPlans(userId), listGoals(userId)]);
  return { careerPlans: p.plans, goals: g.goals };
}
