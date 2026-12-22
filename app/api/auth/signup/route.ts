import { NextResponse } from "next/server";
import { api, body, cookieOptions, SESSION_COOKIE } from "@/lib/session";
import { login, signup } from "@/lib/services";
import { checkSignupConsent, recordSignupConsent, sendVerificationEmail } from "@/lib/trust";
import { applySignupGrowth } from "@/lib/growth";
import { clientIp, limit } from "@/lib/rateLimit";
import { AppError } from "@/lib/errors";
import { cookies } from "next/headers";

/** Set for a day when someone gives an under-18 birth date, so they can't just try an older one. */
const UNDERAGE_COOKIE = "ldp_age";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string; name: string; password: string; birthDate: string; acceptTerms: boolean; ref?: string; community?: string; communityNote?: string; source?: string }>(req);
  // 18+ and terms first, before anything is stored. The birth date is never saved.
  if ((await cookies()).get(UNDERAGE_COOKIE)) throw new AppError(403, "Lively is for adults 18 and over.");
  try {
    checkSignupConsent(b);
  } catch (e) {
    if (!(e instanceof AppError) || e.status !== 403) throw e;
    const no = NextResponse.json({ error: e.message }, { status: 403 });
    no.cookies.set(UNDERAGE_COOKIE, "1", { ...cookieOptions(req), maxAge: 86400 });
    return no;
  }
  // Generous, because a campus or a cafe shares one address.
  await limit("signup", clientIp(req), 30, 60);
  const user = await signup({ email: String(b.email || ""), name: String(b.name || ""), password: String(b.password || "") });
  await recordSignupConsent(user.id);
  // Who invited them (from an invite or share link they opened) and the school or community they picked.
  await applySignupGrowth(user.id, { ref: b.ref, community: b.community, communityNote: b.communityNote, source: b.source }).catch((e) => console.error("signup growth", e));
  await sendVerificationEmail(user.id).catch((e) => console.error("verification email", e));
  const { token } = await login(String(b.email), String(b.password));
  const res = NextResponse.json({ ok: true, next: "/onboarding" });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(req));
  return res;
}, { public: true });
