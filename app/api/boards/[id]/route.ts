import { api, body } from "@/lib/session";
import { deleteBoard, updateBoard } from "@/lib/boards";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = api<Ctx>(async (u, req, ctx) => updateBoard(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteBoard(u.id, (await ctx.params).id));
