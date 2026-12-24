import { api } from "@/lib/session";
import { boardPicture } from "@/lib/boardPicture";

/** What can go in the picture of your board, so you can leave things out before you post it. */
export const GET = api(async (u, req) => {
  const p = await boardPicture(u.id, new URL(req.url).searchParams.get("board"));
  return { title: p.title, layout: p.look.layout, pieces: p.pieces.map(({ id, label, photo, card }) => ({ id, label, photo, words: !!card && card.kind !== "shape", shape: card?.kind === "shape" })) };
});
