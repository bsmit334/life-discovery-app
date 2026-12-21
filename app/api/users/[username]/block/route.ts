import { api, body } from "@/lib/session";
import { setBlock } from "@/lib/blocks";

type Ctx = { params: Promise<{ username: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => setBlock(u.id, (await ctx.params).username, !!(await body<{ block: boolean }>(req)).block));
