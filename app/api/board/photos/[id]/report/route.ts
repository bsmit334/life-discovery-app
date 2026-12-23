import { limit } from "@/lib/rateLimit";
import { api, body } from "@/lib/session";
import { reportPhoto } from "@/lib/sharedAlbums";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => {
  await limit("report", u.id, 30, 1440, "That's a lot of reports for one day. Try again tomorrow.");
  return reportPhoto(u.id, (await ctx.params).id, await body(req));
});
