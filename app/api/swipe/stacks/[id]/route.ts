import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { GUEST_COOKIE, newGuestKey } from "@/lib/planGuests";
import { clientIp, limit } from "@/lib/rateLimit";
import { api, body, cookieOptions } from "@/lib/session";
import { answerStack, joinStack, leaveStack, planMatch, stackView, undoStack, type Who } from "@/lib/swipeTogether";

type Ctx = { params: Promise<{ id: string }> };

const guestKey = async () => (await cookies()).get(GUEST_COOKIE)?.value;

export const GET = api<Ctx>(async (u, _req, ctx) => {
  const v = await stackView(u ? { userId: u.id } : { guestKey: await guestKey() }, (await ctx.params).id);
  if (!v) throw new AppError(404, "This stack isn't available.");
  return v;
}, { public: true });

/** { action: "join", code, name? } | { action: "answer", card, yes } | { action: "undo", card, yes, itemId? } | { action: "plan", card, date? } | { action: "leave" } */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action?: string; code?: string; name?: string; card?: string; yes?: boolean; itemId?: string; date?: string }>(req);
  const key = u ? undefined : await guestKey();
  const who: Who = u ? { userId: u.id } : { guestKey: key };
  if (b.action === "join") {
    if (u) { await joinStack(who, id, b); return stackView(who, id); }
    // Generous enough for a full residence sharing one connection, but not for a script.
    await limit("swipe-join", clientIp(req), 40, 60, "Lots of people are joining from this connection. Try again in an hour.");
    const own = key && /^[A-Za-z0-9_-]{32}$/.test(key) ? key : newGuestKey();
    await joinStack({ guestKey: own }, id, b);
    const res = NextResponse.json(await stackView({ guestKey: own }, id));
    res.cookies.set(GUEST_COOKIE, own, { ...cookieOptions(req), maxAge: 180 * 86400 });
    return res;
  }
  if (b.action === "answer") return answerStack(who, id, b);
  if (b.action === "undo") return undoStack(who, id, b);
  if (b.action === "leave") return leaveStack(who, id);
  if (b.action === "plan") {
    if (!u) throw new AppError(401, "Sign up to make it a plan.");
    return planMatch(u.id, id, b);
  }
  throw new AppError(400, "Unknown action.");
}, { public: true });
