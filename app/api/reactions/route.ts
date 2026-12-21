import { api, body } from "@/lib/session";
import { react } from "@/lib/interact";

export const POST = api(async (u, req) => react(u.id, await body(req)));
