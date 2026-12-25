import { api } from "@/lib/session";
import { deleteWorkout } from "@/lib/workoutStore";

type Ctx = { params: Promise<{ id: string }> };
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteWorkout(u.id, (await ctx.params).id));
