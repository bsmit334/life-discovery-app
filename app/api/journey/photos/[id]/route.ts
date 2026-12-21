import { api } from "@/lib/session";
import { deleteJourneyPhoto } from "@/lib/journey";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = api<Ctx>(async (u, _req, ctx) => {
  const { id } = await ctx.params;
  await deleteJourneyPhoto(u.id, id);
  return { ok: true };
});
