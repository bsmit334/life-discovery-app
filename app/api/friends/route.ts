import { api } from "@/lib/session";
import { listFriends } from "@/lib/friends";

export const GET = api((u) => listFriends(u.id));
