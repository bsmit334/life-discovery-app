import { api, body } from "@/lib/session";
import { createUpload } from "@/lib/storage";
import { limit } from "@/lib/rateLimit";

/** Step 1 of posting: get a one-time upload URL for a photo or video. */
export const POST = api(async (u, req) => {
  const b = await body<{ contentType: string; size: number }>(req);
  await limit("upload", u.id, 150, 1440, "That's a lot of uploads for one day. Try again tomorrow.");
  return createUpload(u.id, String(b.contentType), Number(b.size));
});
