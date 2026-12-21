import { api } from "@/lib/session";
import { unreadMessages } from "@/lib/messages";

export const GET = api(async (u) => ({ count: await unreadMessages(u.id) }));
