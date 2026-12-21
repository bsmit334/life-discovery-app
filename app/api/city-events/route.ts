import { currentCityId } from "@/lib/city";
import { api, body } from "@/lib/session";
import { createEvent, listEvents, type EventInput } from "@/lib/cityEvents";

export const GET = api(async (u, req) => {
  const p = new URL(req.url).searchParams;
  return listEvents(u.id, { city: await currentCityId(), from: p.get("from") ?? undefined, to: p.get("to") ?? undefined, category: (p.get("cat") as never) ?? "all", kind: (p.get("kind") as never) ?? "all", q: p.get("q") ?? undefined });
});

/** A member posts an event, promotion or class. It goes live right away. */
export const POST = api(async (u, req) => createEvent(u.id, await body<EventInput>(req), await currentCityId()));
