import { api } from "@/lib/session";
import { markStoryViewed } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, _req, ctx) => {
  await markStoryViewed(u.id, (await ctx.params).id);
  return { ok: true };
});
