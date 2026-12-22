import { api, body } from "@/lib/session";
import { replyToStory } from "@/lib/storyReplies";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => replyToStory(u.id, (await ctx.params).id, await body(req)));
