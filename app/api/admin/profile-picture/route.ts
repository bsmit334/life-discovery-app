import { api, body } from "@/lib/session";
import { adminClearProfilePicture } from "@/lib/social";

/** Take down a banner or profile photo that breaks the guidelines. */
export const POST = api(async (u, req) => {
  const b = await body<{ username?: string; what?: string }>(req);
  await adminClearProfilePicture(u.id, String(b.username ?? ""), b.what === "avatar" ? "avatar" : "banner");
  return { ok: true };
});
