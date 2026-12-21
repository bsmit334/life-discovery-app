import { api, body } from "@/lib/session";
import { adminResolveUserReport } from "@/lib/blocks";

export const POST = api(async (u, req) => {
  await adminResolveUserReport(u.id, String((await body(req)).reportId));
  return { ok: true };
});
