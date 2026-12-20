import { api, body } from "@/lib/session";
import { deleteCareerPlan, saveCareerPlan, type StoredPlan } from "@/lib/plans";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  return saveCareerPlan(u.id, id, await body<Partial<StoredPlan>>(req));
});

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  const { id } = await ctx.params;
  await deleteCareerPlan(u.id, id);
  return { ok: true };
});
