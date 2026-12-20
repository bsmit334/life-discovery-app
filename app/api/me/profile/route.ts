import { api, body } from "@/lib/session";
import { updateProfile } from "@/lib/social";

export const PATCH = api(async (u, req) => updateProfile(u.id, await body(req)));
