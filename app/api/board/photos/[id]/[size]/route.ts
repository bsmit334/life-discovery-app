import { readPhoto } from "@/lib/boardPhotos";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string; size: string }> };

/** The only way to see an album photo: signed in as someone who's allowed to. Never kept by shared caches. */
export async function GET(_req: Request, ctx: Ctx) {
  const none = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const u = await currentUser();
  if (!u) return none();
  const { id, size } = await ctx.params;
  try {
    const data = await readPhoto(u.id, id, size);
    return new Response(Buffer.from(data), { headers: { "content-type": "image/jpeg", "content-length": String(data.length), "cache-control": "private, max-age=2592000, immutable", vary: "Cookie" } });
  } catch (e) {
    if (e instanceof AppError) return none();
    throw e;
  }
}
