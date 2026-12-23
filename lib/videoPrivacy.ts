// Phones write where a video was filmed (and on what) inside the file. This blanks that out without
// touching the picture or sound, so it works in any browser and takes no time. MP4 and MOV files are
// made of labelled boxes: relabelling a box as "free" tells players to skip it, and nothing moves.
// Uploads go through here in lib/client.ts, so no page can forget.

interface Box { type: string; at: number; head: number; size: number }

const MAX_INDEX = 64 * 1024 * 1024; // a video's index is far smaller; anything bigger is broken

function boxAt(v: DataView, at: number, end: number): Box | null {
  if (at + 8 > end) return null;
  let size = v.getUint32(at), head = 8;
  const type = String.fromCharCode(v.getUint8(at + 4), v.getUint8(at + 5), v.getUint8(at + 6), v.getUint8(at + 7));
  if (size === 1) {
    if (at + 16 > end) return null;
    size = Number(v.getBigUint64(at + 8));
    head = 16;
  } else if (size === 0) size = end - at; // runs to the end
  return size < head ? null : { type, at, head, size };
}

/** Boxes that only describe the video: names, places, camera, dates. Never needed to play it. */
const ABOUT = new Set(["udta", "meta", "uuid"]);

/** Blanks one box: its label becomes "free" and its contents zeros. */
function blank(bytes: Uint8Array, b: Box) {
  bytes.set([0x66, 0x72, 0x65, 0x65], b.at + 4);
  bytes.fill(0, b.at + b.head, b.at + b.size);
}

/** Clean the index ("moov") in place, going into each track. */
function cleanIndex(bytes: Uint8Array, from: number, to: number) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = from; at < to;) {
    const b = boxAt(v, at, to);
    if (!b || b.at + b.size > to) throw new Error("Unreadable video.");
    if (ABOUT.has(b.type)) blank(bytes, b);
    else if (b.type === "trak" || b.type === "moof" || b.type === "traf") cleanIndex(bytes, b.at + b.head, b.at + b.size);
    at += b.size;
  }
}

/** The same video without where, when or on what it was filmed. Throws if the file can't be read as a video. */
export async function withoutPlace(file: File): Promise<File> {
  if (!/^video\/(mp4|quicktime)$/.test(file.type)) return file;
  const parts: BlobPart[] = [];
  let found = false;
  for (let at = 0; at < file.size;) {
    const head = new Uint8Array(await file.slice(at, at + 16).arrayBuffer());
    const v = new DataView(head.buffer);
    // Leftover bytes after the last box: too few to hold anything.
    if (head.length < 8) break;
    const b = boxAt(v, 0, head.length);
    if (!b) throw new Error("Unreadable video.");
    const size = v.getUint32(0) === 0 ? file.size - at : b.size;
    const about = ABOUT.has(b.type);
    if (b.type === "moov" || b.type === "moof" || about) {
      if (size > MAX_INDEX || at + size > file.size) throw new Error("Unreadable video.");
      const bytes = new Uint8Array(await file.slice(at, at + size).arrayBuffer());
      if (about) blank(bytes, { ...b, at: 0, size });
      else { found = true; cleanIndex(bytes, b.head, size); }
      parts.push(bytes);
    } else parts.push(file.slice(at, at + size)); // the picture and sound, as they are
    at += size;
  }
  if (!found) throw new Error("Unreadable video.");
  return new File(parts, "video", { type: file.type });
}
