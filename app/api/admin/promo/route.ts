import { api, body } from "@/lib/session";
import { adminPromo, createHosted, repeatHosted, setPartner, updateHosted, type HostedInput } from "@/lib/eventPromo";

export const GET = api(async (u) => adminPromo(u.id));

/**
 * { action: "partner", eventId, partner, until }  mark (or, with an empty partner, unmark) a partner event
 * { action: "host", ...HostedInput }              add an event hosted by Lively
 * { action: "repeat", eventId, startsOn? }        run a hosted event again
 * { action: "hosted", eventId, capacity?, hidden? }
 */
export const POST = api(async (u, req) => {
  const b = await body<HostedInput & { action: string; eventId?: string; partner?: string; until?: string; hidden?: boolean }>(req);
  const id = String(b.eventId ?? "");
  if (b.action === "partner") return setPartner(u.id, id, { partner: b.partner, until: b.until });
  if (b.action === "repeat") { await repeatHosted(u.id, id, b.startsOn || undefined); return adminPromo(u.id); }
  if (b.action === "hosted") return updateHosted(u.id, id, { capacity: b.capacity, hidden: b.hidden });
  await createHosted(u.id, b);
  return adminPromo(u.id);
});
