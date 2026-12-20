import { api } from "@/lib/session";
import { deleteOwnEvent, getEvent } from "@/lib/cityEvents";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => getEvent((await ctx.params).id, u.id));
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteOwnEvent(u.id, (await ctx.params).id));
