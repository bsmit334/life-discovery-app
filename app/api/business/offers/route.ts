import { api, body } from "@/lib/session";
import { redeemOffer } from "@/lib/offers";

// The business types in a first-timer code when the person comes in.
export const POST = api(async (u, req) => {
  const b = await body<{ activityId?: string; code?: string }>(req);
  return redeemOffer(u.id, String(b.activityId ?? ""), String(b.code ?? ""));
});
