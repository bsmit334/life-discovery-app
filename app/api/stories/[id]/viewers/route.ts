import { api } from "@/lib/session";
import { storyInsights } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => storyInsights(u.id, (await ctx.params).id));
