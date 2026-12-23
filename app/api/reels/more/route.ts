import { currentCityId } from "@/lib/city";
import { refreshedAt } from "@/lib/freshness";
import { reelsMore } from "@/lib/reelsMore";
import { api, body } from "@/lib/session";

/** What comes after members' posts in Reels. POST because the list of what was already shown gets long. */
export const POST = api(async (u, req) => reelsMore(u.id, await currentCityId(), { seen: ((await body(req)) as { seen?: unknown }).seen, since: await refreshedAt() }));
