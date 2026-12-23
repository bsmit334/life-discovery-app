import { api, body } from "@/lib/session";
import { currentCityId } from "@/lib/city";
import { createTrip } from "@/lib/tripStore";

export const POST = api(async (u, req) => createTrip(u.id, await body(req), await currentCityId()));
