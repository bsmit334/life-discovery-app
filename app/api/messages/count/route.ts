import { api } from "@/lib/session";
import { unreadEverywhere } from "@/lib/groupChats";

export const GET = api(async (u) => ({ count: await unreadEverywhere(u.id) }));
