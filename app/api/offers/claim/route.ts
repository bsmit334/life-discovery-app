import { api, body } from "@/lib/session";
import { claimOffer } from "@/lib/offers";

export const POST = api(async (u, req) => {
  const b = await body<{ dealId?: string }>(req);
  return claimOffer(u.id, String(b.dealId ?? ""));
});
