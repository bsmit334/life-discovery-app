import { api } from "@/lib/session";
import { reportStory } from "@/lib/interact";
import { deleteStory } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
/** Report someone else's story. */
export const POST = api<Ctx>(async (u, _req, ctx) => reportStory(u.id, (await ctx.params).id));
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteStory(u.id, (await ctx.params).id);
  return { ok: true };
});
