import { api, body } from "@/lib/session";
import { listWorkouts, saveWorkout } from "@/lib/workoutStore";

export const GET = api((u) => listWorkouts(u.id));
export const POST = api(async (u, req) => saveWorkout(u.id, await body(req)));
