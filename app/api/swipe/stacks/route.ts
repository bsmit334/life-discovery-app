import { api, body } from "@/lib/session";
import { createStack } from "@/lib/swipeTogether";

/** Start a stack with friends: { cards: ["activity:<id>", ...] }. */
export const POST = api(async (u, req) => createStack(u.id, await body(req)));
