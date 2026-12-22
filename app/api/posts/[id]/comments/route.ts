import { api, body } from "@/lib/session";
import { addComment, listComments, saveCommentSettings } from "@/lib/comments";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => listComments((await ctx.params).id, u.id));
export const POST = api<Ctx>(async (u, req, ctx) => {
  const b = await body<{ text?: unknown; replyTo?: unknown }>(req);
  return addComment(u.id, (await ctx.params).id, b.text, b.replyTo);
});
/** Who can comment, and words to hide. Only the post's owner. */
export const PATCH = api<Ctx>(async (u, req, ctx) => saveCommentSettings(u.id, (await ctx.params).id, await body(req)));
