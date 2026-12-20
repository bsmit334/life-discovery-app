import { api, body } from "@/lib/session";
import { reportPost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => reportPost(u.id, (await ctx.params).id, String((await body<{ reason?: string }>(req)).reason || "")));
