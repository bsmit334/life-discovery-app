import { api, body } from "@/lib/session";
import { reportOwnGuide } from "@/lib/ownGuides";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => reportOwnGuide(u.id, (await ctx.params).id, await body(req)));
