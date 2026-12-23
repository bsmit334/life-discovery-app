// The rules for making a video smaller before it's uploaded. No browser code, so they can be tested.

export const MAX_UPLOAD = 50 * 1024 * 1024; // the storage plan's limit for one file
export const MAX_PICK = 2 * 1024 * 1024 * 1024; // the biggest original we try to make smaller
export const MAX_LONG_SECONDS = 300; // the longest video that still looks fine squeezed under the limit
const SHORT_SIDE = 720;
const GOOD_BITS = 3_000_000; // plenty for 720p on a phone
const AUDIO_BITS = 192_000;

export interface VideoFacts { codec: string | null; w: number; h: number; duration: number; size: number; fps: number }
export type VideoPlan =
  /** Already small: keep the picture as it is, only tidy the file so it starts playing sooner. */
  | { way: "tidy" }
  | { way: "shrink"; w: number; h: number; bits: number; fps?: number };

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** `max`: the biggest file allowed. Chats keep it smaller than posts. */
export function planVideo(v: VideoFacts, max = MAX_UPLOAD): VideoPlan {
  const short = Math.min(v.w, v.h);
  const rate = v.duration > 0 ? (v.size * 8) / v.duration : Infinity;
  if (v.codec === "avc" && short <= 1080 && rate <= GOOD_BITS * 1.5 && v.size <= max * 0.95) return { way: "tidy" };
  const s = Math.min(1, SHORT_SIDE / Math.max(1, short));
  // Leave room under the limit for sound, and for encoders that overshoot.
  const room = v.duration > 0 ? (max * 8 * 0.8) / v.duration - AUDIO_BITS : GOOD_BITS;
  return { way: "shrink", w: even(v.w * s), h: even(v.h * s), bits: Math.round(Math.max(300_000, Math.min(GOOD_BITS, room))), ...(v.fps > 33 ? { fps: 30 } : {}) };
}
