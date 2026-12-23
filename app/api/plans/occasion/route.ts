import { api, body } from "@/lib/session";
import { limit } from "@/lib/rateLimit";
import { planOccasion, type PlanInput } from "@/lib/occasionIdeas";

/** Start a plan for a birthday, a holiday or a get-together from the places and events someone picked. */
export const POST = api(async (u, req) => {
  await limit("plan-night", u.id, 20, 60, "That's a lot of plans at once. Give it a little while.");
  return planOccasion(u.id, await body<PlanInput>(req));
});
