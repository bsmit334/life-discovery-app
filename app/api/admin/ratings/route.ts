import { api, body } from "@/lib/session";
import { adminResolveRatingReport } from "@/lib/community";

export const POST = api(async (u, req) => {
  const b = await body<{ reportId: string; hide: boolean }>(req);
  return adminResolveRatingReport(u.id, b.reportId, !!b.hide);
});
