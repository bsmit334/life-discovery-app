import { api } from "@/lib/session";
import { deleteComment } from "@/lib/interact";

type Ctx = { params: Promise<{ id: string }> };
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteComment(u.id, (await ctx.params).id);
  return { ok: true };
});
