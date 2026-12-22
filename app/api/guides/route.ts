import { api, body } from "@/lib/session";
import { createGuide } from "@/lib/creatorGuides";

export const POST = api(async (u, req) => createGuide(u.id, await body(req)));
