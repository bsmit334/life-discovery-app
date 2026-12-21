import { api, body } from "@/lib/session";
import { deleteGoal, updateGoal } from "@/lib/plans";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  return updateGoal(u.id, id, await body(req));
});

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  const { id } = await ctx.params;
  await deleteGoal(u.id, id);
  return { ok: true };
});
