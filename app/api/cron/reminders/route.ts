import { NextResponse } from "next/server";
import { runAllReminders } from "@/lib/notifications";

export const maxDuration = 60;

/** Daily: plan reminders (the day before) and, on Fridays, weekend picks. Vercel Cron sends the CRON_SECRET; nobody else gets in. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  try {
    return NextResponse.json(await runAllReminders());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 503 });
  }
}
