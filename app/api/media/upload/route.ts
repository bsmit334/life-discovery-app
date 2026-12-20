import { AppError } from "@/lib/errors";
import { api } from "@/lib/session";
import { MAX_UPLOAD_BYTES, ownsPath, storageMode, writeLocal } from "@/lib/storage";

/** Local mode only (on Supabase the browser uploads straight to storage). */
export const PUT = api(async (u, req) => {
  if (storageMode() !== "local") throw new AppError(404, "Not found.");
  const p = new URL(req.url).searchParams.get("path") ?? "";
  if (!ownsPath(u.id, p)) throw new AppError(403, "Not your upload.");
  const data = new Uint8Array(await req.arrayBuffer());
  if (!data.length || data.length > MAX_UPLOAD_BYTES) throw new AppError(400, "Files can be up to 50 MB.");
  await writeLocal(p, data);
  return { ok: true };
});
