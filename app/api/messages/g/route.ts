import { api, body } from "@/lib/session";
import { createGroup } from "@/lib/groupChats";

/** Start a group: { usernames, title? } */
export const POST = api(async (u, req) => createGroup(u.id, await body<{ usernames?: unknown; title?: unknown }>(req)));
