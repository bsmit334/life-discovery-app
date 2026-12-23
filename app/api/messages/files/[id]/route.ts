import { readChatFile } from "@/lib/chatExtras";
import { AppError } from "@/lib/errors";
import { currentUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
const none = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/** The only way to a photo, video or recording from a chat: signed in, and able to see the message. ?small=1 gives the small copy. */
export async function GET(req: Request, ctx: Ctx) {
  const u = await currentUser();
  if (!u) return none();
  try {
    const f = await readChatFile(u.id, (await ctx.params).id, new URL(req.url).searchParams.has("small"));
    // The storage link works for an hour. Remember it for less, so a page left open never holds a dead one.
    if ("url" in f) return new Response(null, { status: 302, headers: { location: f.url, "cache-control": "private, max-age=3000", vary: "Cookie" } });
    const base = { "content-type": f.type, "accept-ranges": "bytes", "cache-control": "private, max-age=3000", vary: "Cookie" };
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
    if (!range) return new Response(Buffer.from(f.data), { headers: { ...base, "content-length": String(f.data.length) } });
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), f.data.length - 1) : f.data.length - 1;
    return new Response(Buffer.from(f.data.subarray(start, end + 1)), { status: 206, headers: { ...base, "content-range": `bytes ${start}-${end}/${f.data.length}`, "content-length": String(Math.max(0, end - start + 1)) } });
  } catch (e) {
    if (e instanceof AppError) return none();
    throw e;
  }
}
