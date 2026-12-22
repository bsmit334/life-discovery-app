import { api, body } from "@/lib/session";
import { saveProfileDesign } from "@/lib/social";

/** Save how your profile is laid out: sections, colours, lettering and photo shapes. */
export const PUT = api(async (u, req) => saveProfileDesign(u.id, await body(req)));
