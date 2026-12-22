import { cookies } from "next/headers";
import { api, body, SESSION_COOKIE } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { storedSession } from "@/lib/services";
import { getPushState, savePushSettings, sendPush, subscribe, unsubscribe } from "@/lib/push";

const session = async () => storedSession((await cookies()).get(SESSION_COOKIE)?.value ?? "");

/** Whether phone alerts are on for this device, and what they're for. */
export const GET = api(async (u) => getPushState(u.id, await session()));

/**
 * { action: "on", subscription } turns alerts on here and sends one to prove it works.
 * { action: "sync", userId, subscription } quietly reconnects a device that already had them on, for the same person.
 * { action: "off" }, { action: "test" }, { action: "settings", settings }.
 */
export const POST = api(async (u, req) => {
  const b = await body<{ action?: string; subscription?: unknown; userId?: string; settings?: Record<string, unknown> }>(req);
  const s = await session();
  if (b.action === "on") {
    await subscribe(u.id, s, b.subscription);
    await sendPush(u.id, "test", { title: "Phone alerts are on", body: "You'll hear from friends, your plans and your Friday picks here.", url: "/settings#alerts", tag: "test" }, { session: s });
  } else if (b.action === "sync") {
    // Someone else is signed in on this phone now: they get to choose for themselves.
    if (b.userId !== u.id) return { ok: false };
    await subscribe(u.id, s, b.subscription);
  } else if (b.action === "off") await unsubscribe(u.id, s);
  else if (b.action === "test") {
    if (!(await sendPush(u.id, "test", { title: "Test alert from Lively", body: "It works.", url: "/settings#alerts", tag: "test" }, { session: s }))) {
      throw new AppError(502, "That didn't go through. Turn alerts off and on again, then try once more.");
    }
  } else if (b.action === "settings") await savePushSettings(u.id, b.settings ?? {});
  else throw new AppError(400, "Unknown action.");
  return getPushState(u.id, s);
});
