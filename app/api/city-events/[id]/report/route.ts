import { api, body } from "@/lib/session";
import { reportEvent } from "@/lib/cityEvents";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => {
  const b = await body<{ reason?: string; noteId?: string }>(req);
  await reportEvent(u.id, (await ctx.params).id, String(b.reason ?? ""), b.noteId ? String(b.noteId) : undefined);
});
