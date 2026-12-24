// What you did in each workout (see lib/workoutKinds.ts). Only ever read by the person who did it: friends sharing a
// plan each keep their own, and none of it reaches visitors, recommendations or activity records. It outlives the plan it
// came from, so changing plans never loses your history. Online the table arrives with supabase/052_board_books.sql.
import { db, newId } from "./db";
import { addDays, cityToday } from "./dates";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { reachPiece } from "./boardBlocks";
import { isDay, okId } from "./bookKinds";
import { cleanWorkoutLog, type WorkoutLog } from "./workoutKinds";

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const COLS = "id, plan_id, to_char(day, 'YYYY-MM-DD') as day, data";
export const MAX_LOGS = 5000, SENT = 600;
const toLog = (r: Record<string, any>): WorkoutLog => ({ ...cleanWorkoutLog(parse(r.data)), id: r.id, planId: r.plan_id ?? null, day: r.day });
const guarded = async <T>(fn: () => Promise<T>): Promise<T> => fn().catch((e) => { throw missingTable(e) ? notSwitchedOn() : e; });

/** Your workouts from every plan, newest first. */
export const listWorkouts = (userId: string): Promise<{ logs: WorkoutLog[] }> => guarded(async () => ({
  logs: (await (await db()).query(`select ${COLS} from workout_logs where user_id = $1 order by workout_logs.day desc, created_at desc limit ${SENT}`, [userId])).map(toLog),
}));

/** Saves a finished workout, or changes one. The browser picks the id, so trying again after a lost connection never adds it twice. */
export const saveWorkout = (userId: string, input: Record<string, unknown>): Promise<WorkoutLog> => guarded(async () => {
  const d = await db(), id = okId(input.id) && input.id.startsWith("wl_") ? input.id : newId("wl"), day = isDay(input.day) ? input.day : cityToday();
  // A phone's own day can be one ahead of London's.
  if (day > addDays(cityToday(), 1)) throw new AppError(400, "That day hasn't come yet.");
  const log = cleanWorkoutLog(input);
  if (!log.workoutId) throw new AppError(400, "Pick a workout.");
  const [there] = await d.query("select user_id, plan_id from workout_logs where id = $1", [id]);
  if (there && there.user_id !== userId) throw new AppError(404, "Not found.");
  let planId: string | null = there?.plan_id ?? null;
  if (!there) {
    // The plan may be gone by the time a workout done offline is saved. The workout still counts.
    planId = okId(input.planId) ? await reachPiece(userId, input.planId).then((p) => (p.kind === "workout" ? (p.id as string) : null), () => null) : null;
    const [{ n }] = await d.query("select count(*)::int as n from workout_logs where user_id = $1", [userId]);
    if (n >= MAX_LOGS) throw new AppError(400, `You can keep up to ${MAX_LOGS.toLocaleString("en")} workouts. Delete some old ones first.`);
  }
  const json = JSON.stringify(log);
  if (json.length > 60_000) throw new AppError(400, "That's too much for one workout. Split it into two.");
  const [saved] = await d.query(
    `insert into workout_logs (id, user_id, plan_id, day, data) values ($1,$2,$3,$4,$5::jsonb)
     on conflict (id) do update set day = excluded.day, data = excluded.data where workout_logs.user_id = $2 returning ${COLS}`, [id, userId, planId, day, json]);
  if (!saved) throw new AppError(404, "Not found.");
  return toLog(saved);
});
export const deleteWorkout = (userId: string, id: string) => guarded(async () => {
  await (await db()).query("delete from workout_logs where id = $1 and user_id = $2", [String(id), userId]);
  return { ok: true as const };
});

/** Just which workouts were done when, for the tiles on the board. null until this is switched on. */
export async function trainedDays(userId: string): Promise<WorkoutLog[] | null> {
  try {
    const rows = await (await db()).query("select id, plan_id, to_char(day, 'YYYY-MM-DD') as day, data->>'workoutId' as workout from workout_logs where user_id = $1 order by workout_logs.day desc, created_at desc limit 60", [userId]);
    return rows.map((r) => ({ ...cleanWorkoutLog({ workoutId: r.workout }), id: r.id, planId: r.plan_id ?? null, day: r.day }));
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}
export async function exportWorkouts(userId: string) {
  try {
    return (await (await db()).query(`select ${COLS} from workout_logs where user_id = $1 order by workout_logs.day`, [userId])).map(toLog);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
