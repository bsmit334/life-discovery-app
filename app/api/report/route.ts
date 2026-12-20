import { api, body } from "@/lib/session";
import { reportActivity } from "@/lib/services";

export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; reason: string }>(req);
  return reportActivity(u.id, String(b.activityId), String(b.reason || ""));
});
