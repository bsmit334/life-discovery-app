import { api, body } from "@/lib/session";
import { addItems, type ItemInput } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

/** One item, or { items: [...] } for a pasted schedule. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const b = await body<ItemInput & { items?: ItemInput[] }>(req);
  return addItems(u.id, (await ctx.params).id, Array.isArray(b.items) ? b.items : [b]);
});
