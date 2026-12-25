// Photos come from many sites, often far bigger than a card on a phone. These sites can send a smaller
// copy if the address asks for one. Anything else is used as it is.
export function smallPhoto(url: string, width = 500): string {
  try {
    if (/^https:\/\/(thumb|upload)\.wikimedia\.org\/.*\/thumb\/.*\/1280px-/.test(url)) return url.replace("/1280px-", `/${width <= 330 ? 330 : width <= 500 ? 500 : 960}px-`); // only their standard sizes
    const u = new URL(url);
    if (u.hostname === "images.unsplash.com") {
      const w = Number(u.searchParams.get("w")), h = Number(u.searchParams.get("h"));
      url = url.replace(/([?&])q=(?:[6-9]\d|100)\b/, "$1q=50"); // the rest look the same on a phone (lib/photos.ts)
      if (!w || w <= width) return url;
      return url.replace(/([?&])w=\d+/, `$1w=${width}`).replace(/([?&])h=\d+/, `$1h=${Math.round((h * width) / w)}`);
    }
    if (/\.squarespace(-cdn)?\.com$/.test(u.hostname)) { u.searchParams.set("format", width <= 300 ? "300w" : "500w"); return u.toString(); }
    if (u.hostname.endsWith(".mzstatic.com")) return url.replace(/\/\d+x\d+bb\.(png|jpg)$/, `/${width}x${width}bb-80.jpg`); // album covers
    if (u.hostname === "cdn.shopify.com") { u.searchParams.set("width", String(width)); return u.toString(); }
    return url;
  } catch {
    return url;
  }
}

/** A CSS background with the first photo on top and the next one behind it, in case the first doesn't load. */
export const photoLayers = (...photos: (string | undefined)[]) => photos.filter(Boolean).map((p) => `url("${smallPhoto(p!)}")`).join(", ") || undefined;
