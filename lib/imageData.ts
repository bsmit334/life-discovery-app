/** Fetch an image for a server-drawn picture (4 s at most). Null if it can't. */
export async function imageBytes(src: string | undefined, base: string, maxBytes = 6_000_000): Promise<{ type: string; data: Buffer } | null> {
  if (!src) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(new URL(src, base), { signal: ctl.signal, headers: { "user-agent": "LivelyPreview/1.0" } });
    clearTimeout(t);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return null;
    const data = Buffer.from(await res.arrayBuffer());
    return data.length > maxBytes ? null : { type: type.split(";")[0], data };
  } catch {
    return null;
  }
}

/** The same, as a data URL. */
export async function imageDataUrl(src: string | undefined, base: string, maxBytes = 6_000_000): Promise<string | null> {
  const got = await imageBytes(src, base, maxBytes);
  return got && `data:${got.type};base64,${got.data.toString("base64")}`;
}
