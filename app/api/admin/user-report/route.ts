import { api, body } from "@/lib/session";
import { adminResolveUserReport, adminSuspend } from "@/lib/blocks";

export const POST = api(async (u, req) => {
  const b = await body<{ reportId?: string; suspend?: string; restore?: string }>(req);
  if (b.suspend || b.restore) return adminSuspend(u.id, String(b.suspend || b.restore), !!b.suspend);
  await adminResolveUserReport(u.id, String(b.reportId));
  return { ok: true };
});
