import { api } from "@/lib/session";
import { checkUsername } from "@/lib/social";

/** Is this username free for me? Asked while it's being typed. */
export const GET = api((u, req) => checkUsername(u.id, (new URL(req.url).searchParams.get("name") ?? "").slice(0, 60)));
