import { api, body } from "@/lib/session";
import { deleteBoardItem, updateBoardItem } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  return updateBoardItem(u.id, id, await body(req));
});

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  const { id } = await ctx.params;
  await deleteBoardItem(u.id, id);
  return { ok: true };
});
