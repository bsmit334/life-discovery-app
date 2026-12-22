import { api, body } from "@/lib/session";
import { pinPost } from "@/lib/social";

export const POST = api<{ params: Promise<{ id: string }> }>(async (u, req, ctx) => pinPost(u.id, (await ctx.params).id, !!(await body<{ pin?: boolean }>(req)).pin));
