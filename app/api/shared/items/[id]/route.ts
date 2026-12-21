import { api, body } from "@/lib/session";
import { removeSharedItem, setKeen } from "@/lib/friends";

type Ctx = { params: Promise<{ id: string }> };

export const POST = api<Ctx>(async (u, req, ctx) => setKeen(u.id, (await ctx.params).id, !!(await body<{ keen: boolean }>(req)).keen));
export const DELETE = api<Ctx>(async (u, _req, ctx) => removeSharedItem(u.id, (await ctx.params).id));
