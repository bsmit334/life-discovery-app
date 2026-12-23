import { api, body } from "@/lib/session";
import { deleteOwnEvent, getEvent, updateOwnEvent, type EventInput } from "@/lib/cityEvents";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => getEvent((await ctx.params).id, u.id));
export const PATCH = api<Ctx>(async (u, req, ctx) => updateOwnEvent(u.id, (await ctx.params).id, await body<EventInput>(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteOwnEvent(u.id, (await ctx.params).id));
