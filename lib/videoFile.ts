"use client";
// Opening a video someone picked.
// iPhones don't always answer when a page asks a <video> for a still picture (low power mode, for
// one), so nothing here waits on that alone: we also read the file ourselves, and everything has a time limit.
import type { Input, InputVideoTrack } from "mediabunny";

export interface VideoInfo { w: number; h: number; duration: number; thumb: string }

const OPEN_MS = 20_000; // the longest we wait to learn a video's size and length
const STILL_MS = 4_000; // a still picture is nice to have, so it gets less

export class Stopped extends Error { constructor() { super("Stopped."); } }

/** Gives up when time runs out or the person taps Cancel, even if the browser never answers. */
export function within<T>(work: Promise<T>, ms: number, late: string, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Stopped());
    const stop = () => done(() => reject(new Stopped()));
    const t = setTimeout(() => done(() => reject(new Error(late))), ms);
    const done = (f: () => void) => { clearTimeout(t); signal?.removeEventListener("abort", stop); f(); };
    signal?.addEventListener("abort", stop);
    work.then((v) => done(() => resolve(v)), (e) => done(() => reject(e)));
  });
}

/** Read the file directly. The reader is only downloaded when someone picks a video. */
async function readFile<T>(file: Blob, use: (input: Input, track: InputVideoTrack, mb: typeof import("mediabunny")) => Promise<T>): Promise<T> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: [mb.MP4, mb.QTFF, mb.WEBM] });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("No video in that file.");
    return await use(input, track, mb);
  } finally {
    input.dispose();
  }
}

const sizeFromFile = (file: Blob) => readFile(file, async (input, track) => {
  const [w, h, d] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), input.getDurationFromMetadata()]);
  const duration = d ?? (await input.computeDuration());
  if (!w || !h || !Number.isFinite(duration)) throw new Error("No size.");
  return { w, h, duration };
});

/** A still from the video, 720 wide, read straight from the file. */
const stillFromFile = (file: Blob, at: number): Promise<string> => readFile(file, async (_, track, mb) => {
  if (!(await track.canDecode())) throw new Error("Can't draw it.");
  const got = await new mb.CanvasSink(track, { width: 720 }).getCanvas((await track.getFirstTimestamp()) + at);
  if (!got) throw new Error("No picture there.");
  const c = document.createElement("canvas");
  c.width = got.canvas.width;
  c.height = got.canvas.height;
  c.getContext("2d")!.drawImage(got.canvas, 0, 0);
  return c.toDataURL("image/jpeg", 0.8);
});

function element(url: string) {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const size = new Promise<{ w: number; h: number; duration: number }>((resolve, reject) => {
    v.onloadedmetadata = () => (v.videoWidth && Number.isFinite(v.duration) ? resolve({ w: v.videoWidth, h: v.videoHeight, duration: v.duration }) : reject(new Error("No size.")));
    v.onerror = () => reject(new Error("The browser can't play it."));
  });
  size.catch(() => {});
  v.src = url;
  v.load();
  const still = (at: number) => new Promise<string>((resolve, reject) => {
    v.onseeked = () => {
      try {
        const c = document.createElement("canvas");
        const s = Math.min(1, 720 / v.videoWidth);
        c.width = Math.round(v.videoWidth * s);
        c.height = Math.round(v.videoHeight * s);
        c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.8));
      } catch (e) { reject(e); }
    };
    v.currentTime = at;
  });
  const close = () => { v.onloadedmetadata = v.onseeked = v.onerror = null; v.removeAttribute("src"); v.load(); };
  return { size, still, close };
}

/** Size, length and a still. Never waits forever, and a missing still never stops anyone from posting. */
export async function openVideo(file: Blob, url: string, signal?: AbortSignal): Promise<VideoInfo> {
  const el = element(url);
  try {
    const size = await within(Promise.any([el.size, sizeFromFile(file)]), OPEN_MS, "is taking too long to open.", signal).catch((e) => {
      throw e instanceof AggregateError ? new Error("can't be opened in this browser. Try an MP4.") : e;
    });
    const at = Math.min(0.2, size.duration / 2);
    const thumb = await within(stillFromFile(file, at), STILL_MS, "late", signal)
      .catch((e) => { if (e instanceof Stopped) throw e; return within(el.size.then(() => el.still(at)), STILL_MS / 2, "late", signal); })
      .catch((e) => { if (e instanceof Stopped) throw e; return ""; });
    return { ...size, thumb };
  } finally {
    el.close();
  }
}
