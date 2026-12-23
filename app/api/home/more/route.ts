import { currentCityId } from "@/lib/city";
import { refreshedAt } from "@/lib/freshness";
import { homeMore } from "@/lib/homeMore";
import { api, body } from "@/lib/session";

/** The next piece of Home. POST because the list of what's already on the page gets too long for an address. */
export const POST = api(async (u, req) => homeMore(u.id, await currentCityId(), { ...(await body(req)) as object, since: await refreshedAt() }));
