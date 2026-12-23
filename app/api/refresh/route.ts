import { NextResponse } from "next/server";
import { FRESH_COOKIE, FRESH_SECONDS, topKey } from "@/lib/freshness";
import { api, body, cookieOptions } from "@/lib/session";

/** Someone pulled down for a fresh feed. The server's clock, because that's what ideas are stamped with when they're shown. `top`: what the feed opened with. */
export const POST = api(async (_u, req) => {
  const top = topKey(((await body(req)) as { top?: unknown }).top);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(FRESH_COOKIE, `${Date.now()}${top ? `.${top}` : ""}`, { ...cookieOptions(req), maxAge: FRESH_SECONDS });
  return res;
});
