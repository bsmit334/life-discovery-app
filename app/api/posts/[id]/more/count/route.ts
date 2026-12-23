import { api, body, GUEST_ID } from "@/lib/session";
import { countMore } from "@/lib/postMore";
import { clientIp } from "@/lib/rateLimit";

type Ctx = { params: Promise<{ id: string }> };

/** Someone opened "See more", or tapped one of its links. Totals only. */
export const POST = api<Ctx>(async (u, req, ctx) => {
  await countMore(u?.id ?? GUEST_ID, (await ctx.params).id, u?.id ?? clientIp(req), (await body(req)).item);
  return { ok: true };
}, { public: true });
