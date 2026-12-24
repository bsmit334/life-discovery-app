import { NextResponse } from "next/server";
import { FRESH_COOKIE, FRESH_SECONDS, freshValue } from "@/lib/freshness";
import { api, body, cookieOptions } from "@/lib/session";

/** Someone pulled down for a fresh feed, on a page that can't use lib/refreshFeed.ts (see PullRefresh). `top`: what the feed opened with. */
export const POST = api(async (_u, req) => {
  const { top } = (await body(req)) as { top?: unknown };
  const res = NextResponse.json({ ok: true });
  res.cookies.set(FRESH_COOKIE, freshValue(top), { ...cookieOptions(req), maxAge: FRESH_SECONDS });
  return res;
});
