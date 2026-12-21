import { api, body } from "@/lib/session";
import { reportRating } from "@/lib/community";

export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; username: string; reason?: string }>(req);
  return reportRating(u.id, b.activityId, b.username, b.reason ?? "");
});
