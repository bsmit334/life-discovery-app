import { addPagePhoto } from "@/lib/journalStore";
import { photoForm } from "@/lib/photoForm";
import { api } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { f, photo } = await photoForm(u.id, req);
  return addPagePhoto(u.id, (await ctx.params).id, f.get("every"), f.get("day"), photo);
});
