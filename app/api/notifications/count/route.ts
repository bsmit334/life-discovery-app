import { api } from "@/lib/session";
import { remindersFor, unreadCount } from "@/lib/notifications";

export const GET = api(async (u) => {
  // Fallback for when the daily cron hasn't run: create anything due today (each at most once).
  await remindersFor(u.id).catch(() => 0);
  return { count: await unreadCount(u.id) };
});
