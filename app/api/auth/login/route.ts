import { NextResponse } from "next/server";
import { api, body, cookieOptions, SESSION_COOKIE } from "@/lib/session";
import { login } from "@/lib/services";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string; password: string }>(req);
  const { token, user } = await login(String(b.email || ""), String(b.password || ""));
  const res = NextResponse.json({ ok: true, next: user.role === "admin" ? "/admin" : "/home" });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(req));
  return res;
}, { public: true });
