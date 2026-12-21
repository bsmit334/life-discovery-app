import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { reportMessage, unsendMessage } from "@/lib/messages";

type Ctx = { params: Promise<{ id: string }> };

/** { action: "unsend" } for your own message, { action: "report", reason } for one sent to you. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action?: string; reason?: string }>(req);
  if (b.action === "unsend") await unsendMessage(u.id, id);
  else if (b.action === "report") await reportMessage(u.id, id, b.reason);
  else throw new AppError(400, "Unknown action.");
  return { ok: true };
});
