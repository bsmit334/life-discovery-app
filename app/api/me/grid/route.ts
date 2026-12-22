import { api, body } from "@/lib/session";
import { arrangeGrid } from "@/lib/social";

/** Save the order and pins of your profile grid. */
export const PUT = api(async (u, req) => arrangeGrid(u.id, await body(req)));
