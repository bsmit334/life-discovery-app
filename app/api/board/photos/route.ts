import { addPhoto, myPhotos } from "@/lib/boardPhotos";
import { photoForm } from "@/lib/photoForm";
import { api } from "@/lib/session";

/** Add one of your own photos to a section. The browser sends it already shrunk, in two sizes. */
export const POST = api(async (u, req) => {
  const { f, photo } = await photoForm(u.id, req);
  return addPhoto(u.id, { ...photo, section: f.get("section"), boardId: f.get("boardId"), shared: f.get("shared") === "1" });
});

/** Your own album photos, for picking from when you make a story. */
export const GET = api((u) => myPhotos(u.id));
