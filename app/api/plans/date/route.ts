import { askOut, type AskInput } from "@/lib/dateAsk";
import { currentCityId } from "@/lib/city";
import { dateSpots } from "@/lib/nightOut";
import { limit } from "@/lib/rateLimit";
import { api, body } from "@/lib/session";

/** Ideas to put on a date invite: ?q= to search. */
export const GET = api(async (u, req) => dateSpots(u.id, new URL(req.url).searchParams.get("q") ?? "", await currentCityId()));

/** Ask someone out: { to?, note?, ideas: [{ kind, id } | { kind: "own", title }], days, timeText? } */
export const POST = api(async (u, req) => {
  await limit("ask-out", u.id, 10, 60, "That's a lot of invites at once. Give it a little while.");
  return askOut(u.id, await body<AskInput>(req));
});
