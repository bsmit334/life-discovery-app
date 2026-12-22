import { api, body } from "@/lib/session";
import { adminResolvePostReport } from "@/lib/social";

export const POST = api(async (u, req) => {
  const b = await body<{ reportId: string; hide: boolean; untag?: boolean }>(req);
  await adminResolvePostReport(u.id, String(b.reportId), !!b.hide, !!b.untag);
  return { ok: true };
});
