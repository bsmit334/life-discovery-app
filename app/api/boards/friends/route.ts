import { api } from "@/lib/session";
import { inviteOptions } from "@/lib/boards";

/** Friends you could add to a board you're about to make. */
export const GET = api(async (u) => ({ friends: await inviteOptions(u.id, null) }));
