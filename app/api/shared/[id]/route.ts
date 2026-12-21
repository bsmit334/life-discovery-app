import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { addToSharedBoard, getSharedBoard, inviteToSharedBoard, joinSharedBoard, leaveSharedBoard } from "@/lib/friends";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (u, req, ctx) => {
  const b = await getSharedBoard((await ctx.params).id, u.id, new URL(req.url).searchParams.get("code") ?? undefined);
  if (!b) throw new AppError(404, "Board not found.");
  return b;
});

/** { action: "join", code } | { action: "add", activityId?, title?, note? } | { action: "invite", usernames } | { action: "leave" } */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: string; code?: string; activityId?: string; title?: string; note?: string; usernames?: string[] }>(req);
  if (b.action === "join") return joinSharedBoard(u.id, id, String(b.code ?? ""));
  if (b.action === "add") return addToSharedBoard(u.id, id, b);
  if (b.action === "invite") return inviteToSharedBoard(u.id, id, b.usernames ?? []);
  if (b.action === "leave") {
    await leaveSharedBoard(u.id, id);
    return { ok: true };
  }
  throw new AppError(400, "Unknown action.");
});
