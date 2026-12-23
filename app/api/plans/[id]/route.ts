import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { deletePlan, getPlan, respondToPlan, updatePlan, type RsvpStatus } from "@/lib/friends";
import { invitePeople } from "@/lib/planInvites";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const p = await getPlan(id, u.id, new URL(req.url).searchParams.get("code") ?? undefined);
  if (!p) throw new AppError(404, "Plan not found.");
  return p;
});

/** { action: "respond", status, code? } or { action: "invite", people?, groups? } */
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const b = await body<{ action: string; status?: RsvpStatus; code?: string; people?: unknown; groups?: unknown }>(req);
  if (b.action === "respond") return respondToPlan(u.id, id, b.status as RsvpStatus, b.code);
  if (b.action === "invite") return invitePeople(u.id, id, b);
  throw new AppError(400, "Unknown action.");
});

export const PATCH = api<Ctx>(async (u, req, ctx) => updatePlan(u.id, (await ctx.params).id, await body(req)));

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  await deletePlan(u.id, (await ctx.params).id);
  return { ok: true };
});
