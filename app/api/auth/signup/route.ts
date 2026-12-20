import { NextResponse } from "next/server";
import { api, body, cookieOptions, SESSION_COOKIE } from "@/lib/session";
import { login, signup } from "@/lib/services";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string; name: string; password: string }>(req);
  await signup({ email: String(b.email || ""), name: String(b.name || ""), password: String(b.password || "") });
  const { token } = await login(String(b.email), String(b.password));
  const res = NextResponse.json({ ok: true, next: "/onboarding" });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(req));
  return res;
}, { public: true });
