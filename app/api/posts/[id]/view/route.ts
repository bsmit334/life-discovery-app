import { api } from "@/lib/session";
import { recordPostView } from "@/lib/creators";

type Ctx = { params: Promise<{ id: string }> };

/** Reels calls this once a post has been on screen for a couple of seconds. */
export const POST = api<Ctx>(async (u, _req, ctx) => {
  await recordPostView((await ctx.params).id, u.id);
  return { ok: true };
});
