import { api, body } from "@/lib/session";
import { reportUser } from "@/lib/blocks";

type Ctx = { params: Promise<{ username: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => reportUser(u.id, (await ctx.params).username, await body(req)));
