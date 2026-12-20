import { api, body } from "@/lib/session";
import { addGoal, listGoals } from "@/lib/plans";

export const GET = api((u) => listGoals(u.id));
export const POST = api(async (u, req) => addGoal(u.id, await body(req)));
