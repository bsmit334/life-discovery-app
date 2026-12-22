import { api, body } from "@/lib/session";
import { followSection } from "@/lib/pages";

type Ctx = { params: Promise<{ id: string }> };

export const POST = api<Ctx>(async (u, req, ctx) => followSection(u.id, (await ctx.params).id, (await body<{ follow?: unknown }>(req)).follow === true));
