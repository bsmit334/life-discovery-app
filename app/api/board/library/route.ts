// The photo picker: covers, sections, backgrounds and photos you place on a board.
// Album photos are separate and private: see ../photos.
import { api, body } from "@/lib/session";
import { photoLibrary } from "@/lib/boardStyle";
import { kindOfPath, ownsPath, publicUrl } from "@/lib/storage";
import { AppError } from "@/lib/errors";

export const GET = api(() => photoLibrary());

/** After uploading your own photo: turn its storage path into the URL the board shows. */
export const POST = api(async (u, req) => {
  const { path } = await body<{ path: string }>(req);
  if (typeof path !== "string" || !ownsPath(u.id, path) || kindOfPath(path) !== "image") throw new AppError(400, "That upload isn't yours or isn't a photo.");
  return { url: publicUrl(path) };
});
