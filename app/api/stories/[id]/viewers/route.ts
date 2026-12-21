import { api } from "@/lib/session";
import { storyViewers } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => storyViewers(u.id, (await ctx.params).id));
