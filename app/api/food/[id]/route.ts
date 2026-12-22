import { api, body } from "@/lib/session";
import { deleteEntry, updateEntry } from "@/lib/foodDiary";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = api<Ctx>(async (u, req, ctx) => updateEntry(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteEntry(u.id, (await ctx.params).id);
  return { ok: true };
});
