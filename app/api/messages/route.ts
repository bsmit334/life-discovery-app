import { api } from "@/lib/session";
import { listGroups } from "@/lib/groupChats";
import { inbox } from "@/lib/messages";

export const GET = api(async (u) => ({ ...(await inbox(u.id)), groups: await listGroups(u.id) }));
