import { api, body } from "@/lib/session";
import { insertMore, prepareMore } from "@/lib/postMore";
import { createPost, type NewPostInput } from "@/lib/social";

/** Step 2 of posting: publish the uploaded file with a caption, and its "See more" if there is one. */
export const POST = api(async (u, req) => {
  const b = await body<NewPostInput & { more?: unknown }>(req);
  // Checked first, so a mistake in it stops the post instead of quietly losing what they wrote.
  const more = b.more ? await prepareMore(u.id, b.more) : null;
  const post = await createPost(u.id, b);
  if (more) await insertMore(post.id, more);
  return post;
});
