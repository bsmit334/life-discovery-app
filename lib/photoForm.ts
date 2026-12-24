// Reads a private photo sent by the browser, already shrunk, in two sizes.
import { AppError } from "./errors";
import { limit } from "./rateLimit";

export async function photoForm(userId: string, req: Request) {
  await limit("album", userId, 200, 1440, "That's a lot of photos for one day. Add more tomorrow.");
  if (Number(req.headers.get("content-length") ?? 0) > 4_000_000) throw new AppError(400, "That photo is too big.");
  const f = await req.formData().catch(() => { throw new AppError(400, "That photo didn't arrive. Try again."); });
  const bytes = async (k: string) => { const v = f.get(k); return v instanceof Blob ? new Uint8Array(await v.arrayBuffer()) : new Uint8Array(); };
  return { f, photo: { full: await bytes("full"), small: await bytes("small"), takenOn: f.get("takenOn"), w: f.get("w"), h: f.get("h") } };
}
