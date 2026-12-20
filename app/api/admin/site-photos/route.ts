import { api, body } from "@/lib/session";
import { adminRefreshSitePhotos, adminSetSitePhotoHidden, adminSitePhotos } from "@/lib/sitephoto";

// Fetching a batch of websites can take a little while.
export const maxDuration = 60;

export const GET = api(async (u) => adminSitePhotos(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ action: "refresh" | "hide" | "show"; activityId?: string }>(req);
  if (b.action === "refresh") return adminRefreshSitePhotos(u.id);
  await adminSetSitePhotoHidden(u.id, String(b.activityId), b.action === "hide");
  return adminSitePhotos(u.id);
});
