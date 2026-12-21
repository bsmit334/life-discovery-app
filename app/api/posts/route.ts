import { api, body } from "@/lib/session";
import { createPost, type NewPostInput } from "@/lib/social";

/** Step 2 of posting: publish the uploaded file with a caption. */
export const POST = api(async (u, req) => {
  const b = await body<NewPostInput>(req);
  return createPost(u.id, b);
});
