import { api, body } from "@/lib/session";
import { deleteGuide, updateGuide } from "@/lib/creatorGuides";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = api<Ctx>(async (u, req, ctx) => updateGuide(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteGuide(u.id, (await ctx.params).id));
