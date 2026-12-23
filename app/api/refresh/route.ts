import { NextResponse } from "next/server";
import { FRESH_COOKIE, FRESH_SECONDS } from "@/lib/freshness";
import { api, cookieOptions } from "@/lib/session";

/** Someone pulled down for a fresh feed. The server's clock, because that's what ideas are stamped with when they're shown. */
export const POST = api(async (_u, req) => {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(FRESH_COOKIE, String(Date.now()), { ...cookieOptions(req), maxAge: FRESH_SECONDS });
  return res;
});
