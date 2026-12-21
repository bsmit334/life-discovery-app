import { api } from "@/lib/session";
import { deleteStory } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteStory(u.id, (await ctx.params).id);
  return { ok: true };
});
