import { api, body } from "@/lib/session";
import { recordFeedback } from "@/lib/services";
import type { FeedbackAction } from "@/lib/types";

export const POST = api(async (u, req) => {
  const b = await body<{ activityId: string; action: FeedbackAction }>(req);
  return recordFeedback(u.id, String(b.activityId), b.action);
});
