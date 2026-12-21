import { api, body } from "@/lib/session";
import { cancelGoing, goingFor, updateGoing } from "@/lib/going";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = api<Ctx>(async (u, req, ctx) => {
  const p = await updateGoing(u.id, (await ctx.params).id, await body(req));
  return goingFor(p.activityId, u.id);
});
export const DELETE = api<Ctx>(async (u, req, ctx) => {
  await cancelGoing(u.id, (await ctx.params).id);
  const activityId = new URL(req.url).searchParams.get("activityId");
  return activityId ? goingFor(activityId, u.id) : { ok: true };
});
