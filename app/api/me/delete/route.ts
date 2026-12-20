import { NextResponse } from "next/server";
import { api, SESSION_COOKIE } from "@/lib/session";
import { deleteMyAccount } from "@/lib/services";

export const POST = api(async (u) => {
  await deleteMyAccount(u.id);
  const res = NextResponse.json({ ok: true, next: "/" });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
