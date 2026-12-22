import { api, body } from "@/lib/session";
import { currentCityId } from "@/lib/city";
import { limit } from "@/lib/rateLimit";
import { planNight, type NightInput } from "@/lib/nightOut";

/** Start a night out: when, what kind, where, and who. Every stop comes with spots to vote on. */
export const POST = api(async (u, req) => {
  await limit("plan-night", u.id, 20, 60, "That's a lot of plans at once. Give it a little while.");
  return planNight(u.id, await body<NightInput>(req), await currentCityId());
});
