import { api, body } from "@/lib/session";
import { setFollow } from "@/lib/social";

type Ctx = { params: Promise<{ username: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => setFollow(u.id, (await ctx.params).username, !!(await body<{ follow: boolean }>(req)).follow));
