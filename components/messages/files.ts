"use client";
// Getting photos, videos and voice messages ready on the device, then sending them straight to private storage.
import { call } from "@/lib/client";
import { FILE_TYPES } from "@/lib/chatKinds";
import type { FileStart } from "@/lib/chatFiles";
import { openVideo, prepareVideo, stillFile, Stopped } from "@/lib/videoFile";
import { withoutPlace } from "@/lib/videoPrivacy";

/** A file picked for the next message. `preview` is an object URL: revoke it when it's no longer shown. */
export interface Ready { key: string; kind: "photo" | "video" | "voice"; full: Blob; type: string; small?: Blob; preview: string; w: number; h: number; seconds: number; peaks?: number[] }

const FULL_SIDE = 1600;
const SMALL_SIDE = 480;
const key = () => Math.random().toString(36).slice(2);

function drawn(src: CanvasImageSource, w: number, h: number, side: number, quality: number): Promise<Blob | null> {
  const s = Math.min(1, side / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; // see-through pictures become JPEG
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, "image/jpeg", quality));
}

/** Redrawing a photo leaves out where it was taken and other hidden details, and makes it small enough to load quickly. */
async function photo(file: File): Promise<Ready> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error("We couldn't read that photo. Try a different one, or a screenshot of it.");
  const { width: w, height: h } = bmp;
  const still = file.type !== "image/gif";
  const full = still ? await drawn(bmp, w, h, FULL_SIDE, 0.82) : file;
  const small = still ? await drawn(bmp, w, h, SMALL_SIDE, 0.72) : null;
  bmp.close();
  if (!full) throw new Error("We couldn't read that photo. Try a different one.");
  return { key: key(), kind: "photo", full, type: still ? "image/jpeg" : "image/gif", small: small ?? undefined, preview: URL.createObjectURL(small ?? full), w, h, seconds: 0 };
}

export interface Getting { signal?: AbortSignal; onProgress?: (pct: number) => void }
const LONGEST = 180; // seconds: longer than this looks poor squeezed under the size for chats

/** A video is made smaller on the phone first (lib/videoFile.ts), which also leaves out where it was filmed. */
async function video(file: File, { signal, onProgress }: Getting): Promise<Ready> {
  const max = FILE_TYPES["video/mp4"].max;
  const url = URL.createObjectURL(file);
  try {
    const { w, h, duration, thumb } = await openVideo(file, url, signal).catch((e: Error) => { throw e instanceof Stopped ? e : new Error(`That video ${e.message}`); });
    if (duration > LONGEST && file.size > max) throw new Error(`Videos in chats can be up to ${LONGEST / 60} minutes. Trim it, or send a shorter one.`);
    const ready = await prepareVideo(file, { signal, onProgress, max });
    // Also when the original goes as it is: what's sent never says where it was filmed.
    const full = await withoutPlace(ready).catch(() => { throw new Error("We couldn't read that video. Try a different one, or a new recording of it."); });
    if (!FILE_TYPES[full.type]) throw new Error("That video can't be sent. Use an MP4, MOV or WebM.");
    const still = await stillFile(thumb).then((f) => f && createImageBitmap(f)).catch(() => null);
    const small = still && (await drawn(still, still.width, still.height, SMALL_SIDE, 0.72));
    still?.close();
    return { key: key(), kind: "video", full, type: full.type, small: small ?? undefined, preview: small ? URL.createObjectURL(small) : "", w, h, seconds: Math.round(duration) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const prepareFile = (f: File, how: Getting = {}) => (f.type.startsWith("video/") ? video(f, how) : photo(f));

function put(url: string, blob: Blob, type: string, onLoaded: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", type);
    x.upload.onprogress = (e) => onLoaded(e.loaded);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("That didn't upload. Try again.")));
    x.onerror = () => reject(new Error("That didn't upload. Check your connection."));
    x.send(blob);
  });
}

/** Upload everything and return the ids to send. */
export async function uploadReady(list: Ready[], onProgress: (pct: number) => void): Promise<string[]> {
  const { files } = await call<{ files: FileStart[] }>("/api/messages/files", {
    files: list.map((f) => ({ type: f.type, size: f.full.size, small: !!f.small, w: f.w, h: f.h, seconds: f.seconds, peaks: f.peaks })),
  });
  const total = list.reduce((n, f) => n + f.full.size, 0);
  const done = list.map(() => 0);
  await Promise.all(files.map(async (s, i) => {
    await put(s.uploadUrl, list[i].full, list[i].type, (n) => { done[i] = n; onProgress(Math.min(99, Math.round((done.reduce((a, b) => a + b, 0) / total) * 100))); });
    // The small copy is a nicety: without it the chat shows the full one.
    if (s.smallUrl && list[i].small) await put(s.smallUrl, list[i].small!, "image/jpeg", () => {}).catch(() => {});
  }));
  return files.map((f) => f.id);
}
