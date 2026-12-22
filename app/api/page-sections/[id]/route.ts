import { api, body } from "@/lib/session";
import { removeSection, updateSection } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

/** { title? } or { move: -1 | 1 } */
export const PATCH = api<Ctx>(async (u, req, ctx) => updateSection(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => removeSection(u.id, (await ctx.params).id));
