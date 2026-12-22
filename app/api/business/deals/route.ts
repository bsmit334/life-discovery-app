import { api, body } from "@/lib/session";
import { addDeal } from "@/lib/business";

export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; title?: string; detail?: string; url?: string; endsOn?: string; firstTimer?: boolean }>(req);
  return addDeal(u.id, String(b.activityId), { ...b, firstTimer: b.firstTimer === true });
});
