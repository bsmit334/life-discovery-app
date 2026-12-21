import { api, body } from "@/lib/session";
import { createPlan, listMyPlans } from "@/lib/friends";

export const GET = api((u) => listMyPlans(u.id));
export const POST = api(async (u, req) => createPlan(u.id, await body(req)));
