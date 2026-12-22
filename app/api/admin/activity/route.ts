import { api, body } from "@/lib/session";
import { adminFindActivities, adminSetStatus, adminUpdateActivity } from "@/lib/services";
import type { Activity } from "@/lib/types";

/** Search the listings table on the admin page. */
export const GET = api((u, req) => adminFindActivities(u.id, (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80)));

export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; status?: Activity["status"]; tags?: string[]; quality?: number }>(req);
  if (b.status) return adminSetStatus(u.id, String(b.activityId), b.status);
  return adminUpdateActivity(u.id, String(b.activityId), { tags: b.tags, quality: b.quality });
});
