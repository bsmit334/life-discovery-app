import { api, body } from "@/lib/session";
import { listNotifications, markRead, remindersFor } from "@/lib/notifications";

export const GET = api(async (u) => {
  await remindersFor(u.id).catch(() => 0);
  return listNotifications(u.id);
});

/** Mark some (ids) or all notifications as read. */
export const POST = api(async (u, req) => {
  const b = await body<{ ids?: string[] }>(req);
  await markRead(u.id, Array.isArray(b.ids) ? b.ids.filter((x) => typeof x === "string").slice(0, 100) : undefined);
  return { ok: true };
});
