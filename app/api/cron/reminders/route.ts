import { NextResponse } from "next/server";
import { runAllReminders, runDailyOnce } from "@/lib/notifications";

export const maxDuration = 60;

/**
 * Daily: plan reminders (the day before) and, on Fridays, weekend picks. With the CRON_SECRET it always
 * runs. Without it (the secret isn't set up, or a stranger called) it runs at most once a day, after
 * 9 a.m., and says nothing about the result, so calling it again does nothing.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  try {
    if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return NextResponse.json(await runAllReminders());
    await runDailyOnce();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("daily reminders failed", e);
    return NextResponse.json({ error: "Reminders didn't run." }, { status: 503 });
  }
}
