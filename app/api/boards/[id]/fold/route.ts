import { api } from "@/lib/session";
import { foldBoard } from "@/lib/boards";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, _req, ctx) => foldBoard(u.id, (await ctx.params).id));
