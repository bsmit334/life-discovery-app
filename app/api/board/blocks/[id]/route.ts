import { api, body } from "@/lib/session";
import { removePiece, updatePiece } from "@/lib/boardBlocks";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = api<Ctx>(async (u, req, ctx) => updatePiece(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => removePiece(u.id, (await ctx.params).id));
