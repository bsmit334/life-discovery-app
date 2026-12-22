import { AppError } from "@/lib/errors";
import { addPhoto, myPhotos } from "@/lib/boardPhotos";
import { limit } from "@/lib/rateLimit";
import { api } from "@/lib/session";

/** Add one of your own photos to a section. The browser sends it already shrunk, in two sizes. */
export const POST = api(async (u, req) => {
  await limit("album", u.id, 200, 1440, "That's a lot of photos for one day. Add more tomorrow.");
  if (Number(req.headers.get("content-length") ?? 0) > 4_000_000) throw new AppError(400, "That photo is too big.");
  const f = await req.formData().catch(() => { throw new AppError(400, "That photo didn't arrive. Try again."); });
  const bytes = async (k: string) => { const v = f.get(k); return v instanceof Blob ? new Uint8Array(await v.arrayBuffer()) : new Uint8Array(); };
  return addPhoto(u.id, { full: await bytes("full"), small: await bytes("small"), section: f.get("section"), boardId: f.get("boardId"), takenOn: f.get("takenOn"), w: f.get("w"), h: f.get("h"), shared: f.get("shared") === "1" });
});

/** Your own album photos, for picking from when you make a story. */
export const GET = api((u) => myPhotos(u.id));
