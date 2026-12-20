import fs from "node:fs/promises";
import path from "node:path";
import { contentTypeOfPath, localUploadDir, storageMode } from "@/lib/storage";

type Ctx = { params: Promise<{ path: string[] }> };

/** Local mode only: serve uploaded files, with Range support so videos can seek (Safari needs it). */
export async function GET(req: Request, ctx: Ctx) {
  if (storageMode() !== "local") return new Response("Not found", { status: 404 });
  const rel = (await ctx.params).path.join("/");
  if (!/^u\/[a-z0-9_]+\/[a-f0-9]{24}\.[a-z0-9]+$/i.test(rel)) return new Response("Not found", { status: 404 });
  const file = path.join(localUploadDir(), rel);
  const data = await fs.readFile(file).catch(() => null);
  if (!data) return new Response("Not found", { status: 404 });
  const type = contentTypeOfPath(rel);
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    return new Response(data.subarray(start, end + 1), {
      status: 206,
      headers: { "content-type": type, "content-range": `bytes ${start}-${end}/${data.length}`, "accept-ranges": "bytes", "content-length": String(end - start + 1) },
    });
  }
  return new Response(data, { headers: { "content-type": type, "accept-ranges": "bytes", "content-length": String(data.length), "cache-control": "private, max-age=3600" } });
}
