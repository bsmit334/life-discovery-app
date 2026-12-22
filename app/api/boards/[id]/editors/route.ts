import { api, body } from "@/lib/session";
import { addEditor, inviteOptions, removeEditor } from "@/lib/boards";

type Ctx = { params: Promise<{ id: string }> };
/** Friends the owner could invite. */
export const GET = api<Ctx>(async (u, _req, ctx) => ({ friends: await inviteOptions(u.id, (await ctx.params).id) }));
/** Invite a friend to edit: { userId }. */
export const POST = api<Ctx>(async (u, req, ctx) => addEditor(u.id, (await ctx.params).id, (await body(req)).userId));
/** Remove an editor ({ userId }), or leave the board yourself (no userId). */
export const DELETE = api<Ctx>(async (u, req, ctx) => removeEditor(u.id, (await ctx.params).id, (await body(req).catch((): Record<string, unknown> => ({}))).userId));
