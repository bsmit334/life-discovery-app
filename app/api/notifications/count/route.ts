import { after } from "next/server";
import { api } from "@/lib/session";
import { remindersFor, runDailyOnce, unreadCount } from "@/lib/notifications";

export const maxDuration = 60;

export const GET = api(async (u) => {
  // Fallback for when the daily cron hasn't run: create anything due today (each at most once).
  await remindersFor(u.id).catch(() => 0);
  // The first member to open the app after 9 a.m. also starts the day's run for everyone else.
  after(() => runDailyOnce().catch((e) => console.error("daily run failed", e)));
  return { count: await unreadCount(u.id) };
});
