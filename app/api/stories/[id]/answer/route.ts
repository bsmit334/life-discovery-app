import { api, body } from "@/lib/session";
import { answerStory } from "@/lib/stories";

type Ctx = { params: Promise<{ id: string }> };
/** Vote in a poll, or answer a question. */
export const POST = api<Ctx>(async (u, req, ctx) => answerStory(u.id, (await ctx.params).id, await body(req)));
