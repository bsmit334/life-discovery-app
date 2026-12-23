import { uploadSlot } from "@/lib/chatFiles";
import { AppError } from "@/lib/errors";
import { api } from "@/lib/session";
import { putPrivate, storageMode } from "@/lib/storage";

/** Local mode only (online the browser uploads straight to storage). */
export const PUT = api(async (u, req) => {
  if (storageMode() !== "local") throw new AppError(404, "Not found.");
  const path = new URL(req.url).searchParams.get("path") ?? "";
  const max = await uploadSlot(u.id, path);
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > max) throw new AppError(400, "That file is too big.");
  await putPrivate(path, data);
  return { ok: true };
});
