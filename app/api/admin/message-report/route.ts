import { api, body } from "@/lib/session";
import { adminResolveMessageReport } from "@/lib/messages";

export const POST = api(async (u, req) => {
  const b = await body<{ reportId: string; remove: boolean }>(req);
  await adminResolveMessageReport(u.id, String(b.reportId), !!b.remove);
  return { ok: true };
});
