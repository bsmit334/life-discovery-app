import { openPhoto } from "@/lib/boardPhotos";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string; size: string }> };

/**
 * The only way to see an album photo: as someone who's allowed to, or on a board whose owner shows their photos to
 * everyone and shared its link. Never kept by shared caches, and only for a few minutes by a visitor's own browser.
 */
export async function GET(_req: Request, ctx: Ctx) {
  const none = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const u = await currentUser();
  const { id, size } = await ctx.params;
  try {
    const { data, lasting } = await openPhoto(u?.id ?? null, id, size);
    return new Response(Buffer.from(data), { headers: { "content-type": "image/jpeg", "content-length": String(data.length), "cache-control": lasting ? "private, max-age=2592000, immutable" : "private, max-age=300", vary: "Cookie" } });
  } catch (e) {
    if (e instanceof AppError) return none();
    throw e;
  }
}
