// Photo albums on the Life Board: ready-made sections you fill with your own photos.
// Pure code, shared by the server and the browser.
import { cityToday } from "./dates";
import type { BoardLayoutId } from "./boardTheme";

export interface AlbumPhoto {
  id: string; section: string; caption: string;
  /** YYYY-MM-DD, from the photo itself or typed in. */
  takenOn: string | null;
  w: number; h: number;
  /** On a board you edit with friends: whether they can see it. */
  shared: boolean;
  mine: boolean; by?: string; createdAt: string;
}
/** Your own photo as visitors get it, when you chose to show your photos: no date, and nobody else's. */
export interface SharedPhoto { id: string; section: string; caption: string; w: number; h: number }
export const photoSrc = (id: string, size: "small" | "full") => `/api/board/photos/${id}/${size}`;

export interface Album { key: string; name: string; hint: string; layout: BoardLayoutId; compare?: boolean; checklist?: string }
/** Albums anyone can start from. The trip is next year's; the year in photos is this one. */
export function albums(year: number): Album[] {
  return [
    { key: "memories", name: "Memories", hint: "The good ones, in a collage", layout: "layered" },
    { key: `trip ${year + 1}`, name: `Trip ${year + 1}`, hint: "Before, during and after", layout: "scrapbook" },
    { key: "progress", name: "Progress photos", hint: "Then and now, side by side", layout: "grid", compare: true },
    { key: "bucket list", name: "Bucket list", hint: "Tick it off, add the photo", layout: "layered", checklist: "Bucket list" },
    { key: `my ${year}`, name: `My ${year}`, hint: "Your year in photos", layout: "vision" },
    { key: "places", name: "Places I've been", hint: "A photo from each one", layout: "scrapbook" },
    { key: "friends and family", name: "Friends and family", hint: "Your people", layout: "pinned" },
    { key: "pets", name: "Pets", hint: "They deserve their own board", layout: "shapes" },
    { key: "before and after", name: "Before and after", hint: "A room, a project, a haircut", layout: "grid", compare: true },
  ];
}
/** Sections that put your first and latest photo side by side. */
export const comparesPhotos = (key: string | null) => key === "progress" || key === "before and after";

export const photoDay = (p: AlbumPhoto) => p.takenOn ?? cityToday(new Date(p.createdAt));
/** Newest first, the order they sit in on a board. */
export const sortPhotos = (xs: AlbumPhoto[]) => [...xs].sort((a, b) => photoDay(b).localeCompare(photoDay(a)) || b.createdAt.localeCompare(a.createdAt));
/** Your earliest and latest photo in a set, or null when there's only one day to show. */
export function thenAndNow(photos: AlbumPhoto[]): [AlbumPhoto, AlbumPhoto] | null {
  const mine = photos.filter((p) => p.mine).sort((a, b) => photoDay(a).localeCompare(photoDay(b)) || a.createdAt.localeCompare(b.createdAt));
  return mine.length > 1 ? [mine[0], mine[mine.length - 1]] : null;
}
/** "3 weeks apart", for the pair above. */
export function apart(a: string, b: string): string {
  const n = Math.round(Math.abs(Date.parse(b) - Date.parse(a)) / 86400000);
  const say = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"} apart`;
  return n < 1 ? "Same day" : n < 14 ? say(n, "day") : n < 70 ? say(Math.round(n / 7), "week") : n < 700 ? say(Math.round(n / 30.4), "month") : say(Math.round(n / 365.25), "year");
}

/** The day a photo was taken, from the details a camera writes inside a JPEG. Read before those details are removed. */
export function takenDay(bytes: Uint8Array): string | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (v.getUint16(0) !== 0xffd8) return null;
    for (let at = 2; at + 10 < v.byteLength; at += 2 + v.getUint16(at + 2)) {
      const mark = v.getUint16(at);
      if (mark >> 8 !== 0xff || mark === 0xffda) return null;
      if (mark !== 0xffe1 || v.getUint32(at + 4) !== 0x45786966) continue;
      const t = at + 10, le = v.getUint16(t) === 0x4949;
      const u16 = (o: number) => v.getUint16(t + o, le), u32 = (o: number) => v.getUint32(t + o, le);
      const tag = (dir: number, want: number) => {
        for (let k = 0, n = u16(dir); k < n; k++) if (u16(dir + 2 + k * 12) === want) return u32(dir + 2 + k * 12 + 8);
        return null;
      };
      const first = u32(4), more = tag(first, 0x8769);
      const where = (more !== null ? tag(more, 0x9003) : null) ?? tag(first, 0x0132);
      if (where === null) return null;
      const s = String.fromCharCode(...bytes.subarray(t + where, t + where + 10));
      return /^(19|20)\d\d:(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01])$/.test(s) ? s.replace(/:/g, "-") : null;
    }
  } catch { /* a cut-off or unusual file: no date */ }
  return null;
}
