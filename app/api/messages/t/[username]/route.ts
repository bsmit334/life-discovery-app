import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import type { Outgoing } from "@/lib/chatKinds";
import { acceptRequest, deleteConversation, getThread, sendMessage, setBlock } from "@/lib/messages";

type Ctx = { params: Promise<{ username: string }> };

/** The chat with this person. ?after=<iso> returns only newer messages (the open page checks every few seconds). */
export const GET = api<Ctx>(async (u, req, ctx) => {
  const { username } = await ctx.params;
  return getThread(u.id, decodeURIComponent(username), { after: new URL(req.url).searchParams.get("after") ?? undefined });
});

/** { text?, share?, files?, poll?, sticker?, replyTo? } sends a message. { action: "accept" | "delete" | "block" | "unblock" } manages the chat. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const name = decodeURIComponent((await ctx.params).username);
  const b = await body<Outgoing & { action?: string }>(req);
  if (!b.action) return sendMessage(u.id, name, b);
  if (b.action === "accept") await acceptRequest(u.id, name);
  else if (b.action === "delete") await deleteConversation(u.id, name);
  else if (b.action === "block" || b.action === "unblock") await setBlock(u.id, name, b.action === "block");
  else throw new AppError(400, "Unknown action.");
  return { ok: true };
});
