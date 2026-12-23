// Is a picture from a website a real photo? Many small businesses share their logo or a sale banner instead.
// Loaded only by the background check, because sharp is heavy.
import sharp from "sharp";

const SIDE = 48;

/**
 * Lift a dark picture before counting its colours. In an evening photo every shade is close to black, so it
 * looked like a flat logo: that's how Delilah's, a bar at dusk, lost its photo.
 */
function brighten(px: Buffer) {
  const light: number[] = [];
  for (let i = 0; i < px.length; i += 3) light.push(Math.max(px[i], px[i + 1], px[i + 2]));
  const nearlyBrightest = light.sort((a, b) => a - b)[Math.floor(light.length * 0.98)] || 1;
  const gain = Math.max(1, 250 / nearlyBrightest);
  let sum = 0;
  for (let i = 0; i < px.length; i++) sum += px[i] = Math.min(255, px[i] * gain);
  const mean = sum / px.length / 255;
  if (mean >= 0.4 || mean <= 0) return;
  const curve = Math.max(0.45, Math.log(0.4) / Math.log(mean));
  for (let i = 0; i < px.length; i++) px[i] = 255 * (px[i] / 255) ** curve;
}

/**
 * How much of a picture is one colour, and how many different colours it has. Logos, text cards and stand-ins
 * are mostly one flat colour; photos rarely are. Tuned on 269 pictures sorted by eye (Dec 23, 2026): it
 * stops about 8 in 10 graphics and also drops about 1 in 8 real photos, mostly people on a black stage. A place
 * then shows a map, which is better than a logo or an ad.
 */
export async function colourSpread(bytes: Buffer): Promise<{ biggest: number; variety: number }> {
  const px = await sharp(bytes).flatten({ background: "#fff" }).resize(SIDE, SIDE, { fit: "cover" }).toColourspace("srgb").removeAlpha().raw().toBuffer();
  brighten(px);
  const count = new Map<number, number>();
  for (let i = 0; i < px.length; i += 3) {
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const shares = [...count.values()].map((n) => n / (SIDE * SIDE));
  return { biggest: Math.max(...shares), variety: -shares.reduce((t, p) => t + p * Math.log2(p), 0) };
}

/** Big enough, a usual shape and, when it has to be a photo, not a logo or a text card. */
export async function checkPicture(bytes: Buffer, { photo, minWidth }: { photo: boolean; minWidth: number }): Promise<boolean> {
  try {
    const { width = 0, height = 0, format, hasAlpha } = await sharp(bytes).metadata();
    if (width < minWidth || height < Math.min(minWidth, 350) || width / height > 3 || height / width > 2 || format === "svg") return false;
    if (format === "png" && hasAlpha && !(await sharp(bytes).stats()).isOpaque) return false; // see-through means a logo
    if (!photo) return true;
    const { biggest, variety } = await colourSpread(bytes);
    return biggest <= 0.4 && variety >= 5.5;
  } catch {
    return false; // not a picture we can read
  }
}
