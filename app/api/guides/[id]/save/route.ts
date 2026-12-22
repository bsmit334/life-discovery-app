import { api } from "@/lib/session";
import { saveGuide } from "@/lib/creatorGuides";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, _req, ctx) => saveGuide(u.id, (await ctx.params).id));
