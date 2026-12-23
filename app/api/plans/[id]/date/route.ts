import { callOff, offerDays } from "@/lib/dateAsk";
import { AppError } from "@/lib/errors";
import { limit } from "@/lib/rateLimit";
import { api, body } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

/** The person who asked: { action: "days", days, timeText? } or { action: "off" } */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action?: string; days?: unknown; timeText?: unknown }>(req);
  await limit("date-change", u.id, 30, 60, "That's a lot of changes at once. Give it a little while.");
  if (b.action === "days") return offerDays(u.id, id, b);
  if (b.action === "off") return callOff(u.id, id);
  throw new AppError(400, "Unknown action.");
});
