import { api, body } from "@/lib/session";
import { addJourneyPhoto, listJourneyPhotos } from "@/lib/journey";

export const GET = api((u) => listJourneyPhotos(u.id));

/** After uploading a photo or video: attach it to one of your Journey entries. */
export const POST = api(async (u, req) => {
  const b = await body<{ reflectionId: string; path: string }>(req);
  return addJourneyPhoto(u.id, String(b.reflectionId || ""), String(b.path || ""));
});
