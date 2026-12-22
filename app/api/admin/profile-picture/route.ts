import { api, body } from "@/lib/session";
import { adminClearProfilePicture } from "@/lib/social";

/** Take down a banner, profile photo or profile layout that breaks the guidelines. */
export const POST = api(async (u, req) => {
  const b = await body<{ username?: string; what?: string }>(req);
  await adminClearProfilePicture(u.id, String(b.username ?? ""), b.what === "avatar" || b.what === "design" ? b.what : "banner");
  return { ok: true };
});
