import { api } from "@/lib/session";
import { deleteFirstCard } from "@/lib/firsts";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteFirstCard(u.id, (await ctx.params).id);
  return { ok: true };
});
