import { api } from "@/lib/session";
import { listFollows } from "@/lib/social";

type Ctx = { params: Promise<{ username: string }> };
export const GET = api<Ctx>(async (u, req, ctx) => {
  const type = new URL(req.url).searchParams.get("type") === "following" ? "following" : "followers";
  return listFollows((await ctx.params).username, type, u.id);
});
