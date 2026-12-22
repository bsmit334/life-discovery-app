import { api, body } from "@/lib/session";
import { deleteComment, likeComment, pinComment, reportComment, showComment } from "@/lib/comments";
import { AppError } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };
/** Like, pin, show (your own hidden words) or report a comment. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action?: string; value?: boolean; kind?: string }>(req);
  if (b.action === "like") return likeComment(u.id, id, !!b.value);
  if (b.action === "pin") return pinComment(u.id, id, !!b.value);
  if (b.action === "show") return showComment(u.id, id);
  if (b.action === "report") return reportComment(u.id, id, b.kind);
  throw new AppError(400, "Unknown action.");
});
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteComment(u.id, (await ctx.params).id);
  return { ok: true };
});
