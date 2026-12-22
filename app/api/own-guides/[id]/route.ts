import { api, body } from "@/lib/session";
import { deleteOwnGuide, setGuideHidden, updateOwnGuide } from "@/lib/ownGuides";

type Ctx = { params: Promise<{ id: string }> };
export const PUT = api<Ctx>(async (u, req, ctx) => updateOwnGuide(u.id, (await ctx.params).id, await body(req)));
/** Curators only: hide a shared one, or bring it back. */
export const PATCH = api<Ctx>(async (u, req, ctx) => setGuideHidden(u, (await ctx.params).id, (await body<{ hidden?: boolean }>(req)).hidden === true));
export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deleteOwnGuide(u.id, (await ctx.params).id);
  return { ok: true };
});
