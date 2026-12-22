import { api, body } from "@/lib/session";
import { currentCityId } from "@/lib/city";
import { limit } from "@/lib/rateLimit";
import { createWatchParty, type WatchInput } from "@/lib/watch";

/** Start a watch party: a game or a movie, at your place, a bar or the cinema. */
export const POST = api(async (u, req) => {
  await limit("plan-night", u.id, 20, 60, "That's a lot of plans at once. Give it a little while.");
  return createWatchParty(u.id, await body<WatchInput>(req), await currentCityId());
});
