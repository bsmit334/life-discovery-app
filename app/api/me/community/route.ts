import { api, body } from "@/lib/session";
import { setCommunity } from "@/lib/growth";

export const PUT = api(async (u, req) => {
  const b = await body<{ community?: string | null; note?: string }>(req);
  return setCommunity(u.id, b.community || null, String(b.note ?? ""));
});
