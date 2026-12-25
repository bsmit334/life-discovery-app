// The food diary: what someone ate, for their eyes only. Every function takes the acting userId and only
// touches that person's rows. Nothing here is tracked, shared, or used to suggest things.
import { db, newId, now } from "./db";
import { addDays, cityToday } from "./dates";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cleanEntry, cleanSettings, MACROS, NO_TARGETS, type Entry, type FoodSettings, type WeekDay } from "./foodKinds";

const MAX_A_DAY = 60;
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
/** A day from the address, or today. Tomorrow is allowed so nobody is cut off by a time zone. */
export const diaryDay = (v: unknown) => (isDay(v) && v <= addDays(cityToday(), 1) && v >= "2020-01-01" ? v : cityToday());

const toEntry = (r: Record<string, any>): Entry => ({ id: r.id, day: r.day_text, meal: r.meal, name: r.name, amount: r.amount, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat });
const COLS = "id, to_char(day, 'YYYY-MM-DD') as day_text, meal, name, amount, kcal, protein, carbs, fat";
// Before supabase/054 runs these rows have no target columns, which reads as no targets.
const toSettings = (s: Record<string, any>): FoodSettings => ({ numbers: s.numbers, macros: s.macros, goal: s.goal, targets: { protein: s.protein_goal ?? null, carbs: s.carbs_goal ?? null, fat: s.fat_goal ?? null } });
async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try { return await fn(); } catch (e) {
    if (!missingTable(e)) throw e;
    if (fallback !== undefined) return fallback;
    throw notSwitchedOn();
  }
}

export interface DiaryView { available: boolean; day: string; entries: Entry[]; week: WeekDay[]; recent: Omit<Entry, "id" | "day">[]; settings: FoodSettings | null; canTarget: boolean }
export async function readDiary(userId: string, day: string): Promise<DiaryView> {
  return guard<DiaryView>(async () => {
    const d = await db();
    const from = addDays(day, -6);
    const [entries, sums, recent, [s], [col]] = await Promise.all([
      d.query(`select ${COLS} from food_entries where user_id = $1 and day = $2 order by created_at, id`, [userId, day]),
      d.query("select to_char(day, 'YYYY-MM-DD') as day_text, coalesce(sum(kcal), 0)::int as kcal, round(coalesce(sum(protein), 0))::int as protein, round(coalesce(sum(carbs), 0))::int as carbs, round(coalesce(sum(fat), 0))::int as fat, count(coalesce(protein, carbs, fat))::int as counted, count(*)::int as n from food_entries where user_id = $1 and day between $2 and $3 group by day", [userId, from, day]),
      d.query(`select * from (select distinct on (lower(name), amount) ${COLS}, created_at from food_entries where user_id = $1 order by lower(name), amount, created_at desc) x order by created_at desc limit 12`, [userId]),
      d.query("select * from food_settings where user_id = $1", [userId]),
      d.query("select count(*)::int as n from pg_attribute where attrelid = 'food_settings'::regclass and attname = 'fat_goal' and not attisdropped"),
    ]);
    const by = new Map(sums.map((r) => [r.day_text, r]));
    return {
      available: true, day, entries: entries.map(toEntry),
      week: Array.from({ length: 7 }, (_, i) => { const x = addDays(from, i); const r = by.get(x); return { day: x, n: r?.n ?? 0, kcal: r?.kcal ?? 0, protein: r?.protein ?? 0, carbs: r?.carbs ?? 0, fat: r?.fat ?? 0, counted: r?.counted ?? 0 }; }),
      recent: recent.map(toEntry).map(({ id: _i, day: _d, ...e }) => e),
      settings: s ? toSettings(s) : null, canTarget: col.n > 0,
    };
  }, { available: false, day, entries: [], week: [], recent: [], settings: null, canTarget: false });
}

export async function addEntry(userId: string, input: Record<string, unknown>): Promise<Entry> {
  const e = cleanEntry(input);
  if ("error" in e) throw new AppError(400, e.error);
  if (!isDay(input.day) || diaryDay(input.day) !== input.day) throw new AppError(400, "Pick a day up to today.");
  return guard(async () => {
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from food_entries where user_id = $1 and day = $2", [userId, input.day]);
    if (n >= MAX_A_DAY) throw new AppError(400, "That's as much as one day can hold.");
    const [r] = await d.query(`insert into food_entries (id, user_id, day, meal, name, amount, kcal, protein, carbs, fat, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning ${COLS}`,
      [newId("fd"), userId, input.day, e.meal, e.name, e.amount, e.kcal, e.protein, e.carbs, e.fat, now()]);
    return toEntry(r);
  });
}

export async function updateEntry(userId: string, id: string, input: Record<string, unknown>): Promise<Entry> {
  const e = cleanEntry(input);
  if ("error" in e) throw new AppError(400, e.error);
  return guard(async () => {
    const [r] = await (await db()).query(`update food_entries set meal=$3, name=$4, amount=$5, kcal=$6, protein=$7, carbs=$8, fat=$9 where id=$1 and user_id=$2 returning ${COLS}`,
      [id, userId, e.meal, e.name, e.amount, e.kcal, e.protein, e.carbs, e.fat]);
    if (!r) throw new AppError(404, "Not found.");
    return toEntry(r);
  });
}

export async function deleteEntry(userId: string, id: string) {
  await guard(async () => { await (await db()).query("delete from food_entries where id = $1 and user_id = $2", [id, userId]); });
}

export async function saveFoodSettings(userId: string, input: Record<string, unknown>): Promise<FoodSettings> {
  const s = cleanSettings(input);
  if ("error" in s) throw new AppError(400, s.error);
  return guard(async () => {
    const save = async (more: string[], values: unknown[]) => {
      const cols = ["numbers", "macros", "goal", "updated_at", ...more];
      await (await db()).query(
        `insert into food_settings (user_id, ${cols.join(", ")}) values ($1, ${cols.map((_, i) => `$${i + 2}`).join(", ")})
         on conflict (user_id) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}`,
        [userId, s.numbers, s.macros, s.goal, now(), ...values]);
    };
    const t = MACROS.map((m) => s.targets[m.id]);
    try { await save(MACROS.map((m) => `${m.id}_goal`), t); } catch (e) {
      // The target columns arrive with supabase/054. Everything else can still be saved.
      if (!missingTable(e) || t.some((g) => g !== null)) throw e;
      await save([], []);
      return { ...s, targets: { ...NO_TARGETS } };
    }
    return s;
  });
}

/** Turn it off and take everything with it. */
export async function clearDiary(userId: string) {
  await guard(async () => (await db()).transaction(async (tx) => {
    await tx.query("delete from food_entries where user_id = $1", [userId]);
    await tx.query("delete from food_settings where user_id = $1", [userId]);
  }));
}

export async function exportDiary(userId: string) {
  return guard(async () => {
    const d = await db();
    const [s] = await d.query("select * from food_settings where user_id = $1", [userId]);
    return { settings: s ? toSettings(s) : null, entries: (await d.query(`select ${COLS} from food_entries where user_id = $1 order by day, created_at`, [userId])).map(toEntry) };
  }, { settings: null, entries: [] });
}
