import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";
import { logout } from "@/lib/services";

export async function POST() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await logout(t);
  const res = NextResponse.json({ ok: true, next: "/" });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
