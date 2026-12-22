import { api, body } from "@/lib/session";
import { myOrders, startOrder } from "@/lib/promote";
import { siteUrl } from "@/lib/siteUrl";

// A business buys a Sponsored spot, Pro or an event boost. Off until business_promote is switched on.
export const GET = api(async (u) => ({ orders: await myOrders(u.id) }));

export const POST = api(async (u, req) => {
  const b = await body<{ product?: string; activityId?: string; eventId?: string; interests?: string[] | string; startsOn?: string; note?: string; agree?: boolean }>(req);
  return startOrder(u.id, { ...b, agree: b.agree === true }, { base: siteUrl() });
});
