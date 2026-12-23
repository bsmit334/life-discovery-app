// Photos, videos and voice messages sent in chats. The files are in private storage: only people who can
// see the message can open them, and each time the app checks that first.
// - Two steps: startFiles makes a place for each file and the browser uploads to it, then the message is sent
//   with the file ids (lib/chatExtras.ts). A file that never gets sent is deleted a day later.
// - Unsending a message, deleting a chat or deleting an account deletes the files. A reported message keeps its
//   files, for the curator only, until the report is dealt with.
// - The free storage is small (1 GB for all of Lively), so there's a limit per person and for everyone, and
//   videos leave after VIDEO_DAYS.
import crypto from "node:crypto";
import { db, newId, now, type Row, type Tx } from "./db";
import { FILE_TYPES, MAX_FILES, VIDEO_DAYS, VOICE_SECONDS, type ChatFile } from "./chatKinds";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { limit } from "./rateLimit";
import { CHAT_BUCKET, chatFileSize, getPrivate, removePrivate, signChatDownload, signChatUpload } from "./storage";

const MB = 1024 * 1024;
/** Everyone's chat files together. */
export const CHAT_ROOM = 250 * MB;
/** Chats and Life Board albums together, so posts and stories always have some left. */
const PRIVATE_ROOM = 700 * MB;
const PER_PERSON = 80 * MB;
const MAX_SMALL = 400 * 1024;

const whole = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(v)) || 0));
/** Loudness over a voice message, for drawing it: up to 48 numbers from 0 to 100. */
const cleanPeaks = (v: unknown) => (Array.isArray(v) ? v.slice(0, 48).map((n) => whole(n, 100)) : []);

export interface FileStart { id: string; uploadUrl: string; smallUrl?: string }

/** Make room for files about to be sent. `small` asks for a second, small copy (photos, and the first frame of a video). */
export async function startFiles(me: string, input: unknown): Promise<{ files: FileStart[] }> {
  const list = (Array.isArray(input) ? input : []) as { type?: unknown; size?: unknown; small?: unknown; w?: unknown; h?: unknown; seconds?: unknown; peaks?: unknown }[];
  if (!list.length || list.length > MAX_FILES) throw new AppError(400, `Send up to ${MAX_FILES} at a time.`);
  await limit("chatfile", me, 200, 1440, "That's a lot of photos and videos for one day. Try again tomorrow.");
  const wanted = list.map((f) => {
    const type = String(f?.type ?? "").split(";")[0].trim().toLowerCase();
    const t = FILE_TYPES[type];
    const size = Number(f?.size);
    if (!t) throw new AppError(400, "That kind of file can't be sent. Use a photo, a GIF or a video (MP4, MOV or WebM).");
    if (!(size > 0) || size > t.max) throw new AppError(400, `That ${t.kind === "voice" ? "voice message" : type === "image/gif" ? "GIF" : t.kind} is too big. ${t.kind === "video" ? "Videos" : "They"} can be up to ${Math.round(t.max / MB)} MB.`);
    return { ...t, type, size, small: t.kind !== "voice" && type !== "image/gif" && f.small === true, w: whole(f.w, 10000), h: whole(f.h, 10000), seconds: whole(f.seconds, t.kind === "voice" ? VOICE_SECONDS : 3600), peaks: t.kind === "voice" ? cleanPeaks(f.peaks) : null };
  });
  const adding = wanted.reduce((n, f) => n + f.size, 0);
  try {
    await sweepChatFiles();
    const d = await db();
    const [{ mine, all }] = await d.query("select coalesce(sum(bytes) filter (where user_id = $1), 0)::bigint as mine, coalesce(sum(bytes), 0)::bigint as all from chat_files where not gone", [me]);
    const [{ albums }] = await d.query("select coalesce(sum(bytes), 0)::bigint as albums from board_photos").catch((e) => { if (missingTable(e)) return [{ albums: 0 }]; throw e; });
    if (Number(mine) + adding > PER_PERSON) throw new AppError(400, `You've used your ${PER_PERSON / MB} MB for chat photos, videos and voice messages. Unsend some older ones to make room.`);
    if (Number(all) + adding > CHAT_ROOM || Number(all) + Number(albums) + adding > PRIVATE_ROOM) throw new AppError(503, "Lively's storage for chats is full right now, so photos, videos and voice messages can't be sent. Text still works.");
    const out: FileStart[] = [];
    for (const f of wanted) {
      const id = newId("cf");
      const stem = `c/${me.replace(/[^a-z0-9_]/gi, "")}/${crypto.randomBytes(12).toString("hex")}`;
      const path = `${stem}.${f.ext}`;
      const small = f.small ? `${stem}-small.jpg` : null;
      const [uploadUrl, smallUrl] = await Promise.all([signChatUpload(path), small ? signChatUpload(small) : undefined]);
      await d.query(
        "insert into chat_files (id, user_id, kind, type, path, small_path, w, h, seconds, peaks, bytes, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
        [id, me, f.kind, f.type, path, small, f.w, f.h, f.seconds, f.peaks ? JSON.stringify(f.peaks) : null, f.size, now()],
      );
      out.push({ id, uploadUrl, smallUrl });
    }
    return { files: out };
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** Local mode only: is this a file this person has started and not sent yet? Returns the most it can weigh. */
export async function uploadSlot(me: string, path: string): Promise<number> {
  const [f] = await (await db()).query("select path, type from chat_files where user_id = $1 and not sent and (path = $2 or small_path = $2)", [me, path]);
  if (!f) throw new AppError(403, "Not your upload.");
  return f.path === path ? FILE_TYPES[f.type].max : MAX_SMALL;
}

/** Before sending: these are yours, unsent, and really arrived at a size we allow. */
export async function checkFiles(me: string, ids: unknown): Promise<string[]> {
  const list = [...new Set((Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === "string"))];
  if (!list.length) return [];
  if (list.length > MAX_FILES) throw new AppError(400, `Send up to ${MAX_FILES} at a time.`);
  const d = await db();
  const rows = await d.query("select * from chat_files where id = any($1::text[]) and user_id = $2 and not sent", [list, me]).catch((e) => { if (missingTable(e)) throw notSwitchedOn(); throw e; });
  if (rows.length !== list.length) throw new AppError(400, "That photo or video isn't there any more. Add it again.");
  if (rows.length > 1 && rows.some((r) => r.kind === "voice")) throw new AppError(400, "Send a voice message on its own.");
  await Promise.all(rows.map(async (r) => {
    const [full, small] = await Promise.all([chatFileSize(r.path), r.small_path ? chatFileSize(r.small_path) : null]);
    if (full === null) throw new AppError(400, "That didn't finish uploading. Try again.");
    if (full > FILE_TYPES[r.type].max || (small ?? 0) > MAX_SMALL) throw new AppError(400, "That file is too big.");
    // The small copy is a nicety: without it the chat shows the full one.
    await d.query("update chat_files set bytes = $2, small_path = $3 where id = $1", [r.id, (full || r.bytes) + (small ?? 0), small === null ? null : r.small_path]);
  }));
  return list;
}

/** Put checked files on a message, in the order they were picked. Returns how many of each kind. */
export async function attachFiles(tx: Tx, me: string, messageId: string, ids: string[]) {
  const counts: Partial<Record<ChatFile["kind"], number>> = {};
  for (const [i, id] of ids.entries()) {
    const [f] = await tx.query("update chat_files set message_id = $3, sent = true, position = $4 where id = $1 and user_id = $2 and not sent returning kind", [id, me, messageId, i]);
    if (!f) throw new AppError(400, "That was already sent.");
    counts[f.kind as ChatFile["kind"]] = (counts[f.kind as ChatFile["kind"]] ?? 0) + 1;
  }
  return counts;
}

export const toFile = (r: Row): ChatFile => ({
  id: r.id, kind: r.kind, type: r.type, w: r.w, h: r.h, seconds: r.seconds, peaks: r.peaks ? (typeof r.peaks === "string" ? JSON.parse(r.peaks) : r.peaks) : undefined, small: !!r.small_path, gone: !!r.gone,
});

/** Open a file, once the caller (lib/chatExtras.ts) has said this person may. */
export async function openFile(f: Row, small: boolean): Promise<{ url: string } | { data: Uint8Array; type: string }> {
  const path = small && f.small_path ? f.small_path : f.path;
  const url = await signChatDownload(path);
  if (url) return { url };
  const data = await getPrivate(path);
  if (!data) throw new AppError(404, "That isn't here any more.");
  return { data, type: path === f.small_path ? "image/jpeg" : f.type };
}

/** Let go of a message's files, so the next sweep deletes them. */
export const dropFiles = (tx: Tx, messageId: string) => tx.query("update chat_files set message_id = null where message_id = $1", [messageId]);

/**
 * Delete files nobody can see any more: their message, chat or owner is gone, they were never sent, or they're
 * videos past their time. A record stays until its file is really gone, so a failed try is picked up next time.
 */
export async function sweepChatFiles(): Promise<void> {
  try {
    const d = await db();
    for (let i = 0; i < 10; i++) {
      const rows = await d.query(
        `select f.id, f.path, f.small_path, f.message_id from chat_files f
          where (f.message_id is null and (f.sent or f.user_id is null or f.created_at < now() - interval '1 day'))
             or (f.kind = 'video' and not f.gone and f.created_at < now() - interval '${VIDEO_DAYS} days' and not exists (select 1 from message_reports r where r.message_id = f.message_id and r.status = 'open'))
          order by f.created_at limit 50`,
      );
      if (!rows.length || !(await removePrivate(rows.flatMap((r) => [r.path, r.small_path].filter(Boolean)), CHAT_BUCKET))) return;
      await d.query("delete from chat_files where id = any($1::text[]) and message_id is null", [rows.map((r) => r.id)]);
      await d.query("update chat_files set gone = true, bytes = 0 where id = any($1::text[])", [rows.map((r) => r.id)]);
      if (rows.length < 50) return;
    }
  } catch (e) {
    if (!missingTable(e)) console.error("chat file sweep failed", e);
  }
}
