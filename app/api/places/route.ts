import { api } from "@/lib/session";
import { searchActivities } from "@/lib/services";
import { stopPhoto } from "@/lib/creatorGuides";

/** Place picker for creator guides: published places and ideas by name. */
export const GET = api(async (_u, req) => {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return (await searchActivities(q)).map((a) => ({ id: a.id, title: a.title, category: a.category, address: a.address ?? "", photo: stopPhoto(a).photo ?? "" }));
});
