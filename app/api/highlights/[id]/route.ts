import { api, body } from "@/lib/session";
import { deleteHighlight, saveHighlight } from "@/lib/highlights";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = api<Ctx>(async (u, req, ctx) => saveHighlight(u.id, (await ctx.params).id, await body(req)));

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteHighlight(u.id, (await ctx.params).id);
  return { ok: true };
});
