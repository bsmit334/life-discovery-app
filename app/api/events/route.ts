import { api, body } from "@/lib/session";
import { recordClientEvents } from "@/lib/services";

// Cards shown in the feed and taps on outbound links. See lib/analytics.ts for what's stored.
export const POST = api(async (u, req) => {
  const b = await body<{ events?: unknown }>(req);
  return recordClientEvents(u.id, b.events);
});
