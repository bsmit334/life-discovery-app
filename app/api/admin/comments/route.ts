import { api, body } from "@/lib/session";
import { adminReviewComment } from "@/lib/comments";

export const POST = api(async (u, req) => {
  const b = await body<{ id: string; show: boolean }>(req);
  await adminReviewComment(u.id, String(b.id), b.show === true);
  return { ok: true };
});
