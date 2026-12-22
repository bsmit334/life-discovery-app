import { api } from "@/lib/session";
import { deleteComment, reportComment } from "@/lib/interact";

type Ctx = { params: Promise<{ id: string }> };
/** Report someone else's comment. */
export const POST = api<Ctx>(async (u, _req, ctx) => reportComment(u.id, (await ctx.params).id));
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteComment(u.id, (await ctx.params).id);
  return { ok: true };
});
