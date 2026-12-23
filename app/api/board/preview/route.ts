import { api } from "@/lib/session";
import { previewBoard } from "@/lib/boards";

/** Your own board as others would see it, before you share it. ?board= is one of your other boards. */
export const GET = api(async (u, req) => {
  const q = new URL(req.url).searchParams;
  return previewBoard(u.id, q.get("board"), q.get("plans") === "1");
});
