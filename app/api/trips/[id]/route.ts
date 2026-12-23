import { AppError } from "@/lib/errors";
import { api, body } from "@/lib/session";
import type { TripOp } from "@/lib/tripPlan";
import { changeTrip, deleteTrip, editTrip, getTrip, inviteToTrip, joinTrip, leaveTrip } from "@/lib/tripStore";

type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => getTrip(u.id, (await ctx.params).id));
/** One change to the days, stops, ideas or lists. */
export const POST = api<Ctx>(async (u, req, ctx) => changeTrip(u.id, (await ctx.params).id, await body<TripOp>(req)));
/** Name, place or dates, or who's on it. */
export const PATCH = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body(req);
  if (b.do === "invite") return inviteToTrip(u.id, id, b.usernames);
  if (b.do === "join") return joinTrip(u.id, id, b.code);
  if (b.do === "leave") return leaveTrip(u.id, id, b.userId);
  if (b.do !== undefined) throw new AppError(400, "Something went wrong. Try that again.");
  return editTrip(u.id, id, b);
});
export const DELETE = api<Ctx>(async (u, _req, ctx) => deleteTrip(u.id, (await ctx.params).id));
