// Shared albums: a board made only for photos. Everyone the owner invites adds their own and sees
// everyone else's. It's a separate board with style.album set, so inviting, leaving and deleting work
// the way they do on any board made together. Nobody else ever sees one: it can't be opened to
// friends or everyone, and the files only leave through readPhoto.
import { db } from "./db";
import { AppError } from "./errors";
import { REELS_KEY, sectionKey } from "./boardTheme";
import { getBoardStyle, saveBoardStyle } from "./boardStyle";
import { createBoard, updateBoard, type LifeBoard } from "./boards";
import { addPiece } from "./boardBlocks";
import { listPhotos, moveToAlbum, readPhotoInfo } from "./boardPhotos";
import { isBlockedEitherWay, reportUser } from "./blocks";
import { listBoard } from "./services";

/**
 * Start a shared album from your Life Board. `from` is one of your own albums: its photos move in
 * (only when you say so), along with its look, and the shared album takes its place on the board.
 * Nobody sees anything until you invite them.
 */
export async function startAlbum(userId: string, input: { name?: unknown; from?: unknown; at?: unknown; photos?: unknown }): Promise<LifeBoard> {
  const { available } = await listPhotos(userId, null);
  if (!available) throw new AppError(503, "Photo albums aren't switched on yet.");
  const { style } = await getBoardStyle(userId);
  const from = typeof input.from === "string" && input.from !== REELS_KEY ? sectionKey(input.from) : "";
  const conf = style.sections.find((s) => s.key === from);
  let b = await createBoard(userId, { name: input.name, type: "album" });
  if (conf) {
    const look = { ...(conf.theme ? { theme: conf.theme } : {}), ...(conf.layout && conf.layout !== "free" ? { layout: conf.layout } : {}), ...(conf.font ? { font: conf.font } : {}), bgColor: conf.bgColor ?? null, inkColor: conf.inkColor ?? null, accentColor: conf.accentColor ?? null, paperColor: conf.paperColor ?? null };
    b = await updateBoard(userId, b.id, { style: look });
  }
  let at = typeof input.at === "string" && input.at !== REELS_KEY ? sectionKey(input.at) : "";
  if (from && input.photos === true) {
    await moveToAlbum(userId, from, b.id);
    // An album that only held photos would be left empty behind the shared one, so it goes.
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from board_blocks where user_id = $1 and board_id is null and section = $2", [userId, from]).catch(() => [{ n: 1 }]);
    const used = n > 0 || (await listBoard(userId)).some((i) => i.theme === from) || style.sections.some((s) => s.parent === from) || style.cards.some((c) => c.section === from);
    if (conf && !used) {
      await saveBoardStyle(userId, { sections: style.sections.filter((s) => s.key !== from) });
      at = conf.parent ?? "";
    }
  }
  // Its photo on your Life Board. The album works without it, so a full plan doesn't stop it.
  try { await addPiece(userId, { kind: "board", section: at, data: { boardId: b.id } }); } catch (e) { if (!(e instanceof AppError)) throw e; }
  return b;
}

/** Someone else's photo in an album (or on a board made together) that shouldn't be there. A curator can open it while the report is open. */
export async function reportPhoto(userId: string, id: string, input: { kind?: unknown; reason?: unknown }): Promise<{ ok: true }> {
  const p = await readPhotoInfo(userId, id);
  if (p.userId === userId) throw new AppError(400, "That's your own photo. You can delete it.");
  if (await isBlockedEitherWay(userId, p.userId)) throw new AppError(404, "That photo isn't here any more.");
  const more = typeof input.reason === "string" ? input.reason.trim().slice(0, 500) : "";
  await reportUser(userId, p.username, { kind: input.kind, reason: `Album photo /api/board/photos/${p.id}/full ${more}`.trim() });
  return { ok: true };
}
