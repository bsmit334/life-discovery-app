"use client";
import { changedSomething } from "./ownChange";
import { withoutPlace } from "./videoPrivacy";
/** Asking for more of a feed changes nothing, whatever the method says. */
const ONLY_READS = ["/api/home/more"];
export async function call<T = any>(url: string, data?: unknown, method = "POST"): Promise<T> {
  if (method !== "GET" && !ONLY_READS.includes(url)) changedSomething();
  const res = await fetch(url, {
    method,
    headers: data ? { "content-type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (method !== "GET" && !ONLY_READS.includes(url)) changedSomething();
  // Signed-out visitors can browse; anything that saves or posts sends them to sign up, then back here.
  // Logging in is the exception: there a 401 means a wrong password, and the form has to say so.
  if (res.status === 401 && !url.startsWith("/api/auth/") && typeof window !== "undefined") {
    window.location.href = `/signup?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    throw new Error("Sign up or log in to do that.");
  }
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json as T;
}

/** Sharp on any phone. Photos straight from the camera used to go up at 2560, one to two megabytes each. */
const MAX_SIDE = 1600;

/**
 * Phones hide the exact spot a photo was taken inside the file. Redrawing the photo leaves that out
 * (along with the camera details) before it ever leaves the device, and trims very large photos.
 */
async function withoutHiddenDetails(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  const failed = () => new Error("We couldn't read that photo. Try a different one, or a screenshot of it.");
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw failed(); });
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  // See-through images stay PNG; Safari can't write WebP, so those become PNG too.
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.85));
  if (!blob) throw failed();
  return new File([blob], "photo", { type });
}

const UPLOAD_STALL_MS = 30_000;
/** Worth another try: the connection dropped or stalled, or storage had a hiccup. */
class Flaky extends Error {}

function send(file: File, t: { uploadUrl: string; method: string }, onProgress?: (pct: number) => void, signal?: AbortSignal, keep = true): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Stopped."));
    const x = new XMLHttpRequest();
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => { end(); x.abort(); reject(new Error("Stopped.")); };
    const end = () => { clearTimeout(timer); signal?.removeEventListener("abort", stop); };
    const moving = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { end(); x.abort(); reject(new Flaky("The upload stopped moving. Check your connection and try again.")); }, UPLOAD_STALL_MS);
    };
    signal?.addEventListener("abort", stop);
    x.open(t.method, t.uploadUrl);
    x.setRequestHeader("content-type", file.type);
    // Phones may keep their copy for an hour, instead of asking storage again on every play.
    // Left out on a second try, so it can never be the reason an upload fails.
    if (keep) x.setRequestHeader("cache-control", "max-age=3600");
    x.upload.onprogress = (e) => { moving(); if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => { end(); if (x.status >= 200 && x.status < 300) resolve(); else reject(new (x.status >= 500 ? Flaky : Error)("Upload failed. Try again.")); };
    x.onerror = () => { end(); reject(new Flaky("Upload failed. Check your connection.")); };
    moving();
    x.send(file);
  });
}

/**
 * Upload a photo or video: remove hidden details like where it was taken, ask the server for a one-time URL, then send the file
 * straight there. A dropped or stalled connection gets two more tries, each with a new URL.
 */
export async function uploadFile(original: File, onProgress?: (pct: number) => void, signal?: AbortSignal): Promise<{ path: string; kind: "image" | "video" }> {
  const file = original.type.startsWith("video/")
    ? await withoutPlace(original).catch(() => { throw new Error("We couldn't read that video. Try a different one, or a new recording of it."); })
    : await withoutHiddenDetails(original);
  for (let turn = 1; ; turn++) {
    const t = await call<{ path: string; kind: "image" | "video"; uploadUrl: string; method: string }>("/api/uploads", { contentType: file.type, size: file.size });
    try {
      await send(file, t, onProgress, signal, turn === 1);
      return { path: t.path, kind: t.kind };
    } catch (e) {
      if (!(e instanceof Flaky) || turn === 3) throw e;
      await new Promise((r) => setTimeout(r, turn * 1500));
    }
  }
}

export function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" });
}
