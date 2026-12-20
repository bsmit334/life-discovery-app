import { api, body } from "@/lib/session";
import { createPost } from "@/lib/social";

/** Step 2 of posting: publish the uploaded file with a caption. */
export const POST = api(async (u, req) => {
  const b = await body<{ path: string; caption?: string; activityId?: string }>(req);
  return createPost(u.id, b);
});
