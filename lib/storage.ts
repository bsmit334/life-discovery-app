// Where uploaded photos and videos live.
//  - Online: a public Supabase Storage bucket called "media". The browser uploads
//    straight to Supabase with a one-time signed URL the server creates, so big
//    videos never pass through Vercel (which caps request bodies at 4.5 MB).
//    Needs SUPABASE_URL and SUPABASE_SECRET_KEY (server-only) in the environment.
//  - Locally: files in ./data/uploads, served by /api/media/...
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { AppError } from "./errors";

export const BUCKET = "media";
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // Supabase free plan per-file limit

export const UPLOAD_TYPES: Record<string, { ext: string; kind: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/png": { ext: "png", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/gif": { ext: "gif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/quicktime": { ext: "mov", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
};
const EXT_TYPES = Object.fromEntries(Object.entries(UPLOAD_TYPES).map(([t, v]) => [v.ext, t]));

export type StorageMode = "supabase" | "local" | "off";

export function storageMode(): StorageMode {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) return "supabase";
  return process.env.VERCEL ? "off" : "local";
}

function supabase() {
  return { base: process.env.SUPABASE_URL!.replace(/\/+$/, ""), key: process.env.SUPABASE_SECRET_KEY! };
}

export function localUploadDir(): string {
  if (process.env.DATA_DIR === "memory") return path.join(os.tmpdir(), "ldp-test-uploads");
  const base = process.env.DATA_DIR ? path.dirname(path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR)) : path.join(/* turbopackIgnore: true */ process.cwd(), "data");
  return path.join(base, "uploads");
}

/** Uploads always live under u/<userId>/ so nobody can attach someone else's file to a post. */
export function ownsPath(userId: string, p: string): boolean {
  return new RegExp(`^u/${userId.replace(/[^a-z0-9_]/gi, "")}/[a-f0-9]{24}\\.(${Object.keys(EXT_TYPES).join("|")})$`).test(p);
}

export function kindOfPath(p: string): "image" | "video" {
  const ext = p.split(".").pop() ?? "";
  return UPLOAD_TYPES[EXT_TYPES[ext]]?.kind ?? "image";
}

export function contentTypeOfPath(p: string): string {
  return EXT_TYPES[p.split(".").pop() ?? ""] ?? "application/octet-stream";
}

export function publicUrl(p: string): string {
  return storageMode() === "supabase" ? `${supabase().base}/storage/v1/object/public/${BUCKET}/${p}` : `/api/media/${p}`;
}

export interface UploadTarget {
  path: string;
  kind: "image" | "video";
  uploadUrl: string;
  method: "PUT";
}

export async function createUpload(userId: string, contentType: string, size: number): Promise<UploadTarget> {
  const t = UPLOAD_TYPES[contentType];
  if (!t) throw new AppError(400, "Use a photo (JPG, PNG, WebP, GIF) or a video (MP4, MOV, WebM).");
  if (!(size > 0) || size > MAX_UPLOAD_BYTES) throw new AppError(400, "Files can be up to 50 MB.");
  const p = `u/${userId}/${crypto.randomBytes(12).toString("hex")}.${t.ext}`;
  const mode = storageMode();
  if (mode === "off") throw new AppError(503, "Uploads aren't switched on yet. The site owner needs to add the storage keys (see DEPLOY.md).");
  if (mode === "local") return { path: p, kind: t.kind, uploadUrl: `/api/media/upload?path=${encodeURIComponent(p)}`, method: "PUT" };
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/upload/sign/${BUCKET}/${p}`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: "{}",
  });
  const json = (await res.json().catch(() => ({}))) as { url?: string };
  if (!res.ok || !json.url) {
    console.error("storage sign failed", res.status, json);
    throw new AppError(502, "Couldn't start the upload. Try again in a minute.");
  }
  return { path: p, kind: t.kind, uploadUrl: `${base}/storage/v1${json.url}`, method: "PUT" };
}

/** Local mode only: write the uploaded bytes. */
export async function writeLocal(p: string, data: Uint8Array) {
  const file = path.join(localUploadDir(), p);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

/** Has the file actually been uploaded? (Checked before a post is created.) */
export async function objectExists(p: string): Promise<boolean> {
  const mode = storageMode();
  if (mode === "local") return fs.stat(path.join(localUploadDir(), p)).then(() => true, () => false);
  if (mode === "off") return false;
  const res = await fetch(`${supabase().base}/storage/v1/object/public/${BUCKET}/${p}`, { method: "HEAD" }).catch(() => null);
  return !!res?.ok;
}

/** Best effort: a leftover file is harmless, so failures are only logged. */
export async function removeObject(p: string) {
  try {
    const mode = storageMode();
    if (mode === "local") await fs.rm(path.join(localUploadDir(), p), { force: true });
    if (mode === "supabase") {
      const { base, key } = supabase();
      await fetch(`${base}/storage/v1/object/${BUCKET}`, {
        method: "DELETE",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ prefixes: [p] }),
      });
    }
  } catch (e) {
    console.error("storage remove failed", e);
  }
}

/**
 * Photos only their owner may see (board albums) live apart from everything else: online in a
 * bucket with no public addresses, locally in a folder /api/media never serves. The app reads them
 * itself and hands them over after checking who is asking.
 */
export const PRIVATE_BUCKET = "private";
const privateFile = (p: string) => path.join(localUploadDir(), "private", p);

export async function putPrivate(p: string, data: Uint8Array): Promise<void> {
  const mode = storageMode();
  if (mode === "off") throw new AppError(503, "Uploads aren't switched on yet.");
  if (mode === "local") {
    await fs.mkdir(path.dirname(privateFile(p)), { recursive: true });
    return fs.writeFile(privateFile(p), data);
  }
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/${PRIVATE_BUCKET}/${p}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "image/jpeg" }, body: Buffer.from(data) });
  if (!res.ok) {
    console.error("private upload failed", res.status);
    throw new AppError(502, "Couldn't save that photo. Try again in a minute.");
  }
}

export async function getPrivate(p: string): Promise<Uint8Array | null> {
  const mode = storageMode();
  if (mode === "off") return null;
  if (mode === "local") return fs.readFile(privateFile(p)).catch(() => null);
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/${PRIVATE_BUCKET}/${p}`, { headers: { apikey: key, authorization: `Bearer ${key}` } }).catch(() => null);
  return res?.ok ? new Uint8Array(await res.arrayBuffer()) : null;
}

/**
 * Photos, videos and voice messages in chats. Also private, but videos are too big to pass through the app
 * (Vercel stops at 4.5 MB), so the browser sends and fetches them straight from storage with a link that is
 * made for one file, after the app has checked who is asking, and soon stops working.
 */
export const CHAT_BUCKET = "chat";
const CHAT_LINK_SECONDS = 3600;

export async function signChatUpload(p: string): Promise<string> {
  const mode = storageMode();
  if (mode === "off") throw new AppError(503, "Uploads aren't switched on yet.");
  if (mode === "local") return `/api/messages/files/upload?path=${encodeURIComponent(p)}`;
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/upload/sign/${CHAT_BUCKET}/${p}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: "{}" });
  const json = (await res.json().catch(() => ({}))) as { url?: string };
  if (!res.ok || !json.url) {
    console.error("chat upload sign failed", res.status);
    throw new AppError(502, "Couldn't start the upload. Try again in a minute.");
  }
  return `${base}/storage/v1${json.url}`;
}

/** Online: a link to the file that works for an hour. Locally there's none, so the app reads the file with getPrivate. */
export async function signChatDownload(p: string): Promise<string | null> {
  if (storageMode() !== "supabase") return null;
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/sign/${CHAT_BUCKET}/${p}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: CHAT_LINK_SECONDS }) }).catch(() => null);
  const json = (await res?.json().catch(() => ({}))) as { signedURL?: string } | undefined;
  if (!res?.ok || !json?.signedURL) throw new AppError(502, "Couldn't open that. Try again in a minute.");
  return `${base}/storage/v1${json.signedURL}`;
}

/** How big the file that arrived really is, or null when nothing did. */
export async function chatFileSize(p: string): Promise<number | null> {
  const mode = storageMode();
  if (mode === "local") return fs.stat(privateFile(p)).then((s) => s.size, () => null);
  if (mode === "off") return null;
  const { base, key } = supabase();
  const res = await fetch(`${base}/storage/v1/object/info/${CHAT_BUCKET}/${p}`, { headers: { apikey: key, authorization: `Bearer ${key}` } }).catch(() => null);
  if (!res?.ok) return null;
  const info = (await res.json().catch(() => ({}))) as { size?: number; metadata?: { size?: number } };
  return Number(info.size ?? info.metadata?.size ?? 0);
}

/** True when they're gone, so the caller can keep its record of any that aren't. */
export async function removePrivate(paths: string[], bucket: typeof PRIVATE_BUCKET | typeof CHAT_BUCKET = PRIVATE_BUCKET): Promise<boolean> {
  const mode = storageMode();
  if (!paths.length || mode === "off") return true;
  try {
    if (mode === "local") {
      for (const p of paths) await fs.rm(privateFile(p), { force: true });
      return true;
    }
    const { base, key } = supabase();
    for (let i = 0; i < paths.length; i += 200) {
      const res = await fetch(`${base}/storage/v1/object/${bucket}`, {
        method: "DELETE",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ prefixes: paths.slice(i, i + 200) }),
      });
      if (!res.ok) throw new Error(String(res.status));
    }
    return true;
  } catch (e) {
    console.error("private remove failed", e);
    return false;
  }
}

/** Delete everything a person ever uploaded (used when an account is deleted). */
export async function removeUserFiles(userId: string) {
  const id = userId.replace(/[^a-z0-9_]/gi, "");
  if (!id) return;
  try {
    const mode = storageMode();
    if (mode === "local") await fs.rm(path.join(localUploadDir(), "u", id), { recursive: true, force: true });
    if (mode !== "supabase") return;
    const { base, key } = supabase();
    const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
    for (let i = 0; i < 50; i++) {
      const res = await fetch(`${base}/storage/v1/object/list/${BUCKET}`, { method: "POST", headers, body: JSON.stringify({ prefix: `u/${id}`, limit: 100 }) });
      const files = res.ok ? ((await res.json()) as { name: string }[]) : [];
      if (!files.length) return;
      const del = await fetch(`${base}/storage/v1/object/${BUCKET}`, { method: "DELETE", headers, body: JSON.stringify({ prefixes: files.map((f) => `u/${id}/${f.name}`) }) });
      if (!del.ok) throw new Error(`delete failed: ${del.status}`);
    }
  } catch (e) {
    console.error("storage cleanup failed", e);
  }
}
