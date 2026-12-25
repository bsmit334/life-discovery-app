import { reachPiece } from "@/lib/boardBlocks";
import { openRecipes } from "@/lib/bookServer";
import { api } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
/** ?entries=a,b: the recipes behind those entries. */
export const GET = api<Ctx>(async (u, req, ctx) => openRecipes(u.id, (await reachPiece(u.id, (await ctx.params).id)) as Parameters<typeof openRecipes>[1], (new URL(req.url).searchParams.get("entries") ?? "").split(",").slice(0, 300)));
