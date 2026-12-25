import { after } from "next/server";
import { api } from "@/lib/session";
import { getLive } from "@/lib/live";
import { APP_VERSION } from "@/lib/version";
import { remindersFor, runDailyOnce } from "@/lib/notifications";
import { runUpkeepIfDue } from "@/lib/upkeep";

export const maxDuration = 60;

/** Unread numbers, and with ?since=<iso> whatever arrived after that. Without it (the app was just opened) anything due today is created first. */
export const GET = api(async (u, req) => {
  const since = new URL(req.url).searchParams.get("since");
  if (!since) {
    // Fallback for when the daily cron hasn't run: create anything due today (each at most once).
    await remindersFor(u.id).catch(() => 0);
    // The first member to open the app after 9 a.m. also starts the day's run for everyone else.
    after(() => runDailyOnce().catch((e) => console.error("daily run failed", e)));
    // And the twice-daily one: new events, and deleting what's past its date.
    after(() => runUpkeepIfDue().catch((e) => console.error("upkeep failed", e)));
  }
  return { ...(await getLive(u.id, since)), version: APP_VERSION };
});
