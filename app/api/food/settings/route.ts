import { api, body } from "@/lib/session";
import { saveFoodSettings } from "@/lib/foodDiary";

export const PUT = api(async (u, req) => saveFoodSettings(u.id, await body(req)));
