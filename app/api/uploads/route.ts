import { api, body } from "@/lib/session";
import { createUpload } from "@/lib/storage";

/** Step 1 of posting: get a one-time upload URL for a photo or video. */
export const POST = api(async (u, req) => {
  const b = await body<{ contentType: string; size: number }>(req);
  return createUpload(u.id, String(b.contentType), Number(b.size));
});
