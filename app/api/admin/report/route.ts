import { api, body } from "@/lib/session";
import { adminResolveReport } from "@/lib/services";

export const POST = api(async (u, req) => {
  const b = await body<{ reportId: string; hide: boolean }>(req);
  await adminResolveReport(u.id, String(b.reportId), !!b.hide);
  return { ok: true };
});
