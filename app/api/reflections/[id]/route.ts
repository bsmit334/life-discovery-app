import { api, body } from "@/lib/session";
import { deleteReflection, updateReflection } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (u, req, ctx) => updateReflection(u.id, (await ctx.params).id, await body(req)));

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteReflection(u.id, (await ctx.params).id);
  return { ok: true };
});
