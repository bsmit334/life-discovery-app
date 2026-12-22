import { api } from "@/lib/session";
import { currentCityId } from "@/lib/city";
import { searchForStory } from "@/lib/stories";

/** What you can put on a story: ?kind=people (friends, creators, businesses) or ?kind=places. */
export const GET = api(async (u, req) => {
  const p = new URL(req.url).searchParams;
  return searchForStory(u.id, p.get("kind") === "places" ? "places" : "people", p.get("q") ?? "", await currentCityId());
});
