import { api } from "@/lib/session";
import { peopleToInvite } from "@/lib/planInvites";

/** Group chats, friends and recent crews to invite. ?plan=<id> when adding to a plan that exists. */
export const GET = api((u, req) => peopleToInvite(u.id, new URL(req.url).searchParams.get("plan") ?? undefined));
