import { api, body } from "@/lib/session";
import { adminHideItem, removeItem, updateItem, type ItemInput } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

/** Change an item, { cancelled }, or { move: -1 | 1 }. Curators can send { hidden }. */
export const PATCH = api<Ctx>(async (u, req, ctx) => {
  const b = await body<ItemInput & { move?: unknown; hidden?: unknown }>(req);
  const { id } = await ctx.params;
  return typeof b.hidden === "boolean" ? adminHideItem(u.id, id, b.hidden) : updateItem(u.id, id, b);
});
export const DELETE = api<Ctx>(async (u, _req, ctx) => removeItem(u.id, (await ctx.params).id));
