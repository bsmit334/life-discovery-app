import { api, body } from "@/lib/session";
import { saveCreatorLinks } from "@/lib/creators";

export const PATCH = api(async (u, req) => saveCreatorLinks(u.id, await body(req)));
