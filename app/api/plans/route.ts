import { api, body } from "@/lib/session";
import { createPlan, listMyPlans } from "@/lib/friends";
import { invitePeople } from "@/lib/planInvites";

export const GET = api((u) => listMyPlans(u.id));

/** who: { people, groups } invites friends, group chats and anyone else in the same go. */
export const POST = api(async (u, req) => {
  const { who, ...input } = await body<Parameters<typeof createPlan>[1] & { who?: { people?: unknown[]; groups?: unknown[] } }>(req);
  const plan = await createPlan(u.id, input);
  if (!who?.people?.length && !who?.groups?.length) return plan;
  const result = await invitePeople(u.id, plan.id, who);
  return { ...result.plan, result };
});
