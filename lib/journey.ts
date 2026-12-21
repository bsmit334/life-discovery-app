// Your own photos and videos on Journey entries (the things you've tried). Private to the owner:
// every function takes the acting userId and only touches that user's rows.
// Online the table arrives with supabase/010_board_styles.sql; until then reads say available: false.
import { db, newId, now } from "./db";
import { AppError } from "./errors";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";

export const MAX_PHOTOS_PER_ENTRY = 12;

export interface JourneyPhoto { id: string; reflectionId: string; url: string; kind: "image" | "video"; createdAt: string }

const missingTable = (e: unknown) => /does not exist|undefined_table|42P01/i.test(String((e as { message?: string })?.message ?? "") + String((e as { code?: string })?.code ?? ""));
const toPhoto = (r: Record<string, any>): JourneyPhoto => ({ id: r.id, reflectionId: r.reflection_id, url: r.url, kind: r.kind, createdAt: new Date(r.created_at).toISOString() });

/** Every photo you've added, grouped by Journey entry, oldest first within each entry. */
export async function listJourneyPhotos(userId: string): Promise<{ available: boolean; photos: Record<string, JourneyPhoto[]> }> {
  try {
    const rows = await (await db()).query("select * from journey_photos where user_id = $1 order by created_at", [userId]);
    const photos: Record<string, JourneyPhoto[]> = {};
    for (const r of rows.map(toPhoto)) (photos[r.reflectionId] ??= []).push(r);
    return { available: true, photos };
  } catch (e) {
    if (missingTable(e)) return { available: false, photos: {} };
    throw e;
  }
}

/** Attach a file you've just uploaded to one of your own Journey entries. */
export async function addJourneyPhoto(userId: string, reflectionId: string, path: string): Promise<JourneyPhoto> {
  if (typeof path !== "string" || !ownsPath(userId, path)) throw new AppError(400, "That upload isn't yours.");
  const d = await db();
  const [own] = await d.query("select 1 from reflections where id = $1 and user_id = $2", [String(reflectionId), userId]);
  if (!own) throw new AppError(404, "Journey entry not found.");
  const [{ n }] = await d.query("select count(*)::int as n from journey_photos where reflection_id = $1", [reflectionId]);
  if (n >= MAX_PHOTOS_PER_ENTRY) throw new AppError(400, `Up to ${MAX_PHOTOS_PER_ENTRY} photos per entry.`);
  if (!(await objectExists(path))) throw new AppError(400, "The upload didn't finish. Try again.");
  const row = { id: newId("jph"), reflection_id: reflectionId, url: publicUrl(path), kind: kindOfPath(path), created_at: now() };
  await d.query(
    "insert into journey_photos (id,user_id,reflection_id,url,kind,storage_path,created_at) values ($1,$2,$3,$4,$5,$6,$7)",
    [row.id, userId, reflectionId, row.url, row.kind, path, row.created_at],
  );
  return toPhoto(row);
}

export async function deleteJourneyPhoto(userId: string, id: string) {
  const rows = await (await db()).query("delete from journey_photos where id = $1 and user_id = $2 returning storage_path", [String(id), userId]);
  if (!rows.length) throw new AppError(404, "Photo not found.");
  await removeObject(rows[0].storage_path);
}

/** Files to remove from storage when an account is deleted. */
export async function journeyPaths(userId: string): Promise<string[]> {
  try {
    return (await (await db()).query("select storage_path from journey_photos where user_id = $1", [userId])).map((r) => r.storage_path);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
