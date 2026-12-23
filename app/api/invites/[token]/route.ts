import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { answerAsk } from "@/lib/dateAsk";
import { getSharedPage } from "@/lib/growth";
import { AppError } from "@/lib/errors";
import { answerAsGuest, answerAsMember, GUEST_COOKIE, newGuestKey, validKey, withdrawFromInvite, type GuestStatus } from "@/lib/planGuests";
import { clientIp, limit } from "@/lib/rateLimit";
import { api, body, cookieOptions } from "@/lib/session";

type Ctx = { params: Promise<{ token: string }> };

/** Answer a plan's invite. Members answer as themselves; anyone else gives a first name. { status, name? } */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { token } = await ctx.params;
  const b = await body<{ status?: GuestStatus; name?: string }>(req);
  const jar = await cookies();
  const key = jar.get(GUEST_COOKIE)?.value;
  const page = await getSharedPage(token);
  // Somebody asking somebody out: one answer, with an idea and a day. { status: yes | later | no, idea?, day?, name? }
  if (page?.kind === "plan" && page.isDate) {
    await limit("date-answer", u?.id ?? clientIp(req), 40, 60, "Lots of answers are coming from this connection. Try again in an hour.");
    const own = validKey(key) ? key : newGuestKey();
    const res = NextResponse.json(await answerAsk(page.planId, { userId: u?.id, key: own }, b));
    if (!u) res.cookies.set(GUEST_COOKIE, own, { ...cookieOptions(req), maxAge: 180 * 86400 });
    return res;
  }
  if (u) {
    if (!["in", "maybe", "out"].includes(b.status as string)) throw new AppError(400, "Pick in, maybe or can't.");
    return answerAsMember(u.id, token, b.status!, key);
  }
  // Generous enough for a full residence sharing one connection, but not for a script.
  await limit("invite-answer", clientIp(req), 40, 60, "Lots of answers are coming from this connection. Try again in an hour.");
  const own = key && /^[A-Za-z0-9_-]{32}$/.test(key) ? key : newGuestKey();
  const res = NextResponse.json(await answerAsGuest(token, own, b));
  res.cookies.set(GUEST_COOKIE, own, { ...cookieOptions(req), maxAge: 180 * 86400 });
  return res;
}, { public: true });

/** Take back an answer given without an account. */
export const DELETE = api<Ctx>(async (_u, _req, ctx) => {
  await withdrawFromInvite((await ctx.params).token, (await cookies()).get(GUEST_COOKIE)?.value);
  return { ok: true };
}, { public: true });
