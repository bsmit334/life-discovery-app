import { api, body } from "@/lib/session";
import { setLike } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => setLike(u.id, (await ctx.params).id, !!(await body<{ like: boolean }>(req)).like));
