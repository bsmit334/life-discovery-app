import { api, body, GUEST_ID } from "@/lib/session";
import { guide, parseAnswers } from "@/lib/guide";
import { currentCityId } from "@/lib/city";

// Open to signed-out visitors too: it only reads published listings and, for members, their own data.
export const POST = api(async (u, req) => guide(u?.id ?? GUEST_ID, parseAnswers(await body(req)), await currentCityId()), { public: true });
