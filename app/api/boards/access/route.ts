import { api } from "@/lib/session";
import { boardAccess } from "@/lib/boards";

/** Every board of yours and who can see it. */
export const GET = api((u) => boardAccess(u.id));
