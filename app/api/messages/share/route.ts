import { api, body } from "@/lib/session";
import { createGroup, sendToGroup, shareToGroups } from "@/lib/groupChats";
import { shareToPeople } from "@/lib/messages";

/** { usernames?, groupIds?, newGroup?, share: { kind: "activity" | "post" | "plan", id }, note? }. newGroup puts the people in one chat. */
export const POST = api(async (u, req) => {
  const b = await body<{ usernames?: unknown; groupIds?: unknown; newGroup?: boolean; share?: unknown; note?: unknown }>(req);
  if (b.newGroup) {
    const { chatId, failed } = await createGroup(u.id, { usernames: b.usernames });
    await sendToGroup(u.id, chatId, { share: b.share, text: b.note });
    return { sent: [], failed, groups: 1, chatId };
  }
  const g = await shareToGroups(u.id, b.groupIds, b.share, b.note);
  const people = Array.isArray(b.usernames) && b.usernames.length ? await shareToPeople(u.id, b.usernames, b.share, b.note) : { sent: [], failed: [] };
  if (!g.sent && !g.failed.length && !people.sent.length && !people.failed.length) return shareToPeople(u.id, [], b.share);
  return { sent: people.sent, failed: [...people.failed, ...g.failed.map((error) => ({ username: "", error }))], groups: g.sent };
});
