import { api, body } from "@/lib/session";
import { openPlanChat } from "@/lib/groupChats";

/** { planId }: the plan's group chat, made on first use. */
export const POST = api(async (u, req) => openPlanChat(u.id, String((await body<{ planId?: string }>(req)).planId ?? "")));
