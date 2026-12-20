import { NextResponse } from "next/server";
import { CITY_COOKIE, isCityId } from "@/lib/cities";

/** Switch the city you're browsing. Public: it only sets a preference cookie. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isCityId(body?.city)) return NextResponse.json({ error: "Unknown city." }, { status: 400 });
  const res = NextResponse.json({ ok: true, city: body.city });
  const https = req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:";
  res.cookies.set(CITY_COOKIE, body.city, { sameSite: "lax", secure: https, path: "/", maxAge: 365 * 86400 });
  return res;
}
