import { AppError } from "@/lib/errors";
import { saveReminderSettings } from "@/lib/notifications";
import { validUnsubscribe } from "@/lib/unsubscribe";
import { NextResponse } from "next/server";

/** Mail apps post here themselves when someone taps their "Unsubscribe" button, so the signed link is the only check. */
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams;
  const userId = q.get("u") ?? "";
  if (!validUnsubscribe(userId, q.get("s") ?? "")) return NextResponse.json({ error: "That link isn't right. You can switch emails off in Settings." }, { status: 400 });
  try {
    await saveReminderSettings(userId, { email: false });
  } catch (e) {
    // A deleted account gets no emails anyway.
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (!/foreign key/i.test((e as Error).message)) throw e;
  }
  return NextResponse.json({ ok: true });
}
