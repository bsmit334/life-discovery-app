import { api, body } from "@/lib/session";
import { reportPost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => {
  const b = await body<{ reason?: string; kind?: string }>(req);
  return reportPost(u.id, (await ctx.params).id, String(b.reason || ""), String(b.kind || "other"));
});
