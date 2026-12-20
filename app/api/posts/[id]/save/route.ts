import { api } from "@/lib/session";
import { savePost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, _req, ctx) => savePost(u.id, (await ctx.params).id));
