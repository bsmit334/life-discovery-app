import { api, body } from "@/lib/session";
import { currentCityId } from "@/lib/city";
import { starterFor, startBoard } from "@/lib/quickstart";

/** Interests in, a suggested board out. */
export const POST = api(async (u, req) => starterFor(u.id, await body(req), await currentCityId()));
/** Keep the board and finish set-up. */
export const PUT = api(async (u, req) => startBoard(u.id, await body(req)));
