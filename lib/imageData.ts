/** Fetch an image for a server-drawn picture (4 s at most), as a data URL. Null if it can't. */
export async function imageDataUrl(src: string | undefined, base: string, maxBytes = 6_000_000): Promise<string | null> {
  if (!src) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(new URL(src, base), { signal: ctl.signal, headers: { "user-agent": "LivelyPreview/1.0" } });
    clearTimeout(t);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) return null;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}
