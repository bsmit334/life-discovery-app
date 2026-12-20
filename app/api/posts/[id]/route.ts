import { api, body } from "@/lib/session";
import { deletePost, updatePost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (u, req, ctx) => updatePost(u.id, (await ctx.params).id, await body(req)));

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deletePost(u.id, (await ctx.params).id);
  return { ok: true };
});
