import { api, body } from "@/lib/session";
import { addComment, listComments } from "@/lib/interact";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => listComments((await ctx.params).id, u.id));
export const POST = api<Ctx>(async (u, req, ctx) => addComment(u.id, (await ctx.params).id, (await body(req)).text));
