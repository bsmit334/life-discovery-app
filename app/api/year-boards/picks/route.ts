import { currentCityId } from "@/lib/city";
import { api } from "@/lib/session";
import { yearPicks } from "@/lib/yearPicks";

/** Your saves and a few ideas, to add to a list. */
export const GET = api(async (u) => ({ picks: await yearPicks(u.id, await currentCityId()) }));
