import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import type { Outgoing } from "@/lib/chatKinds";
import { addToGroup, answerGroup, getGroup, leaveGroup, muteGroup, removeFromGroup, renameGroup, sendToGroup } from "@/lib/groupChats";

type Ctx = { params: Promise<{ id: string }> };

/** The group chat. ?after=<iso> returns only recent messages (the open page checks every few seconds). */
export const GET = api<Ctx>(async (u, req, ctx) => getGroup(u.id, (await ctx.params).id, { after: new URL(req.url).searchParams.get("after") ?? undefined }));

/** Send { text?, share?, files?, poll?, sticker?, replyTo? }, or { action } to join, decline, leave, rename, add, remove, mute or unmute. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<Outgoing & { action?: string; title?: unknown; usernames?: unknown; username?: string }>(req);
  switch (b.action) {
    case undefined: return sendToGroup(u.id, id, b);
    case "join": return answerGroup(u.id, id, true);
    case "decline": return answerGroup(u.id, id, false);
    case "leave": return leaveGroup(u.id, id);
    case "rename": return renameGroup(u.id, id, b.title);
    case "add": return addToGroup(u.id, id, b.usernames);
    case "remove": return removeFromGroup(u.id, id, String(b.username ?? ""));
    case "mute": case "unmute": return muteGroup(u.id, id, b.action === "mute");
    default: throw new AppError(400, "Unknown action.");
  }
});
