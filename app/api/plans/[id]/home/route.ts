import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { planHome, saveHome, showHome } from "@/lib/planHome";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (u, _req, ctx) => {
  const h = await planHome((await ctx.params).id, u.id);
  if (!h) throw new AppError(404, "Plan not found.");
  return h;
});

/** Host only. { address, detail } saves it (empty removes it); { show: username, on } lets someone see it. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ address?: string; detail?: string; show?: string; on?: boolean }>(req);
  return b.show ? showHome(u.id, id, b.show, b.on !== false) : saveHome(u.id, id, b);
});
