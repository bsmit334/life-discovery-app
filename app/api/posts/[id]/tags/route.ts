import { api, body } from "@/lib/session";
import { postTags, setPostTags, untagMe } from "@/lib/interact";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => postTags((await ctx.params).id, u.id));
// Your own post: set who's tagged. DELETE: take yourself off a post you were tagged in.
export const POST = api<Ctx>(async (u, req, ctx) => setPostTags(u.id, (await ctx.params).id, (await body(req)).usernames));
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await untagMe(u.id, (await ctx.params).id);
  return { ok: true };
});
