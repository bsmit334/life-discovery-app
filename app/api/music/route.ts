import { AppError } from "@/lib/errors";
import { genreMusic } from "@/lib/music";
import { genreOf } from "@/lib/musicKinds";
import { api } from "@/lib/session";

/** One genre's new and popular releases. Anyone can look. */
export const GET = api(async (_u, req) => {
  const g = genreOf(new URL(req.url).searchParams.get("genre"));
  if (!g) throw new AppError(404, "We don't have that genre.");
  return genreMusic(g.id).catch(() => { throw new AppError(502, "We couldn't reach Apple Music just now. Try again in a minute."); });
}, { public: true });
