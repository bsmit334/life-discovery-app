import { api, body } from "@/lib/session";
import { savePreferences } from "@/lib/services";
import type { Preferences } from "@/lib/types";

export const POST = api(async (u, req) => {
  const b = await body<Partial<Preferences>>(req);
  // learned weights are never client-writable
  const { learned: _ignored, userId: _id, ...safe } = b;
  return savePreferences(u.id, safe);
});
