// Saving photos off a board to your phone or computer: which ones you may keep, and what the files are called.
// Pure code, shared by the board and the tests.
import { photoDay, photoSrc, type AlbumPhoto } from "./albums";
import { smallPhoto } from "./photoSize";

export interface SavePhoto {
  id: string; url: string; small: string; name: string;
  /** Whose it is: "" when it's yours. */
  by: string;
  /** YYYY-MM-DD, for album photos. */
  day?: string;
  /** A free stock photo rather than one somebody here added. */
  stock?: boolean;
}
/** A photo sitting on the board some other way: on a card, picked for a save, behind the board. */
export interface Placed { id: string; url: string | null | undefined; name: string }

/** Who uploaded a photo, from its address. Null for anything that wasn't uploaded to Lively. */
export function uploaderOf(url: string): string | null {
  return /^(?:https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/media|\/api\/media)\/u\/([a-z0-9_]+)\/[a-f0-9]{24}\.(?:jpg|png|webp|gif)$/i.exec(url)?.[1] ?? null;
}
const STOCK = /^https:\/\/images\.unsplash\.com\/photo-[\w-]+(?=\?|$)/;

/**
 * The photos on a board you can keep: the ones you and the people on it added, then the free stock photos.
 * A business's photo or a post by someone who isn't on the board stays where it is; `left` counts those.
 */
export function savablePhotos(album: AlbumPhoto[], placed: Placed[], people: { id: string; name: string }[], me: string): { photos: SavePhoto[]; left: number } {
  const who = new Map(people.map((p) => [p.id.replace(/[^a-z0-9_]/gi, ""), p.id === me ? "" : p.name.split(" ")[0]]));
  const mine: SavePhoto[] = album.map((p) => ({ id: p.id, url: photoSrc(p.id, "full"), small: photoSrc(p.id, "small"), name: p.caption, by: p.mine ? "" : p.by?.split(" ")[0] || "A friend", day: photoDay(p) }));
  const stock: SavePhoto[] = [], seen = new Set<string>();
  let left = 0;
  for (const p of placed) {
    if (!p.url) continue;
    const free = STOCK.exec(p.url)?.[0], url = free ? `${free}?w=1600&q=80&fm=jpg&fit=max` : p.url;
    if (seen.has(url)) continue;
    seen.add(url);
    const by = who.get(uploaderOf(url) ?? "-");
    if (free) stock.push({ id: p.id, url, small: smallPhoto(p.url, 300), name: p.name, by: "", stock: true });
    else if (by !== undefined) mine.push({ id: p.id, url, small: url, name: p.name, by });
    else left++;
  }
  return { photos: [...mine, ...stock], left };
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
/** "2026-07-04 Cottage weekend.jpg". Two with the same name get a number. */
export function fileName(p: Pick<SavePhoto, "name" | "day">, type: string, used: Set<string>): string {
  const words = p.name.replace(/[^\p{L}\p{N} _-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  const base = [p.day, words].filter(Boolean).join(" ") || "Photo", ext = EXT[type] ?? "jpg";
  let name = `${base}.${ext}`;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).${ext}`;
  used.add(name.toLowerCase());
  return name;
}

let table: Uint32Array | null = null;
function crc32(b: Uint8Array): number {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** One zip file with everything in it. Photos are already as small as they get, so nothing is squeezed further. */
export function zip(files: { name: string; data: Uint8Array<ArrayBuffer> }[], day: string): Uint8Array<ArrayBuffer>[] {
  const [y, m, d] = day.split("-").map(Number), date = ((y - 1980) << 9) | (m << 5) | d;
  const out: Uint8Array<ArrayBuffer>[] = [], list: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.data);
    // What both headers share: version, UTF-8 names, not squeezed, noon, the day, checksum, sizes, name length.
    const common = (v: DataView, o: number) => {
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, 12 << 11, true); v.setUint16(o + 8, date, true);
      v.setUint32(o + 10, crc, true); v.setUint32(o + 14, f.data.length, true); v.setUint32(o + 18, f.data.length, true); v.setUint16(o + 22, name.length, true);
    };
    const head = new Uint8Array(30 + name.length), h = new DataView(head.buffer);
    h.setUint32(0, 0x04034b50, true); common(h, 4); head.set(name, 30);
    const entry = new Uint8Array(46 + name.length), e = new DataView(entry.buffer);
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); common(e, 6); e.setUint32(42, at, true); entry.set(name, 46);
    out.push(head, f.data); list.push(entry);
    at += head.length + f.data.length;
  }
  const end = new Uint8Array(22), v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true);
  v.setUint32(12, list.reduce((n, x) => n + x.length, 0), true); v.setUint32(16, at, true);
  return [...out, ...list, end];
}
