import { api, body } from "@/lib/session";
import { skillsOfPosts, tagSkills } from "@/lib/skillVideos";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (_u, _req, ctx) => {
  const { id } = await ctx.params;
  return { skills: (await skillsOfPosts([id]))[id] ?? [] };
});

/** Set the skills on your own video. */
export const POST = api<Ctx>(async (u, req, ctx) => ({ skills: await tagSkills(u.id, (await ctx.params).id, await body(req)) }));
